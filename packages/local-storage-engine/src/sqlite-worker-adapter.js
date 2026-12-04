/**
 * Main-thread proxy for the existing database adapter contract. Transaction
 * methods return Promises: consumers must await every all/get/run call.
 * Callback values stay on the main thread; only the SQLite snapshot and query
 * results cross the worker boundary. A fresh MessagePort isolates each call.
 */
export function createSqliteWorkerAdapter({
    worker, MessageChannelCtor = globalThis.MessageChannel, maxBytes = 64 * 1024 * 1024,
    timeoutMs = 120_000,
}) {
    if (typeof worker?.postMessage !== "function" || typeof MessageChannelCtor !== "function" ||
        !Number.isSafeInteger(maxBytes) || maxBytes < 1 ||
        !Number.isSafeInteger(timeoutMs) || timeoutMs < 1) {
        throw new TypeError("A module worker and MessageChannel are required");
    }
    function failure(code) {
        const error = new Error("SQLite worker operation failed");
        error.code = code;
        return error;
    }
    function connect(operation, database, definition, context = {}, transaction = false) {
        if (context?.signal?.aborted) throw context.signal.reason ?? failure("CANCELLED");
        const { port1, port2 } = new MessageChannelCtor();
        let readyResolve, readyReject, completeResolve, completeReject, closed = false, nextId = 0;
        const pending = new Map();
        const ready = transaction ? new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; }) : null;
        const complete = new Promise((resolve, reject) => { completeResolve = resolve; completeReject = reject; });
        // A worker can fail before the transaction-ready handshake settles.
        void complete.catch(() => {});
        const timer = setTimeout(() => rejectAll(failure("WORKER_TIMEOUT")), timeoutMs);
        function cleanup() {
            if (closed) return;
            closed = true;
            clearTimeout(timer);
            context?.signal?.removeEventListener?.("abort", cancel);
            worker.removeEventListener?.("error", crash);
            worker.removeEventListener?.("messageerror", crash);
            port1.close();
        }
        function rejectAll(error) {
            if (closed) return;
            readyReject?.(error);
            for (const [, reject] of pending.values()) reject(error);
            pending.clear();
            completeReject(error);
            cleanup();
        }
        function crash() { rejectAll(failure("WORKER_FAILED")); }
        function cancel() {
            try { port1.postMessage({ type: "cancel" }); } catch {}
            // SQLite is synchronous inside the worker. Its event loop may not
            // receive the cancellation message until the current call yields.
            rejectAll(failure("CANCELLED"));
        }
        port1.onmessage = ({ data }) => {
            if (data?.type === "ready") readyResolve?.();
            else if (data?.type === "progress") {
                try { context?.onProgress?.(data.value); } catch {}
            } else if (data?.type === "queryResult" && pending.has(data.id)) {
                const [resolve, reject] = pending.get(data.id);
                pending.delete(data.id);
                data.ok ? resolve(data.value) : reject(failure(data.error?.code ?? "SQLITE_QUERY_FAILED"));
            } else if (data?.type === "complete") {
                if (data.ok) {
                    if (pending.size) { rejectAll(failure("WORKER_PROTOCOL")); return; }
                    if (transaction && readyResolve) readyResolve();
                    completeResolve(data.result);
                    cleanup();
                } else rejectAll(failure(data.error?.code ?? "SQLITE_OPERATION_FAILED"));
            } else if (data?.type === "timeout") {
                rejectAll(failure("CANCELLED"));
            }
        };
        port1.start?.();
        worker.addEventListener?.("error", crash);
        worker.addEventListener?.("messageerror", crash);
        context?.signal?.addEventListener?.("abort", cancel, { once: true });
        if (context?.signal?.aborted) cancel();
        if (closed) return { ready, complete, query, end, pending };
        try {
            const requestedMaxBytes = Number.isSafeInteger(context?.maxBytes) && context.maxBytes > 0
                ? Math.min(context.maxBytes, maxBytes) : maxBytes;
            worker.postMessage({ operation, database, definition, port: port2, maxBytes: requestedMaxBytes }, [port2]);
        } catch (error) {
            rejectAll(error);
        }
        function query(method, sql, params = []) {
            if (closed) return Promise.reject(failure("TRANSACTION_CLOSED"));
            if (context?.signal?.aborted) return Promise.reject(context.signal.reason ?? failure("CANCELLED"));
            return new Promise((resolve, reject) => {
                const id = ++nextId;
                pending.set(id, [resolve, reject]);
                try { port1.postMessage({ type: "query", id, method, sql, params }); }
                catch (error) { pending.delete(id); reject(error); }
            });
        }
        function end(type) { if (!closed) port1.postMessage({ type }); }
        return { ready, complete, query, end, pending };
    }
    async function scoped(operation, database, callback, definition, context) {
        const channel = connect(operation, database, definition, context, true);
        await channel.ready;
        let active = true;
        const tx = Object.freeze({
            all(sql, params = []) { return active ? channel.query("all", sql, params) : Promise.reject(failure("TRANSACTION_CLOSED")); },
            get(sql, params = []) { return active ? channel.query("get", sql, params) : Promise.reject(failure("TRANSACTION_CLOSED")); },
            run(sql, params = []) {
                return active && operation === "edit" ? channel.query("run", sql, params)
                    : Promise.reject(failure(active ? "READ_ONLY" : "TRANSACTION_CLOSED"));
            },
        });
        let value;
        try {
            // A callback may be waiting on unrelated application work. A worker
            // failure or timeout must still release the caller and close tx.
            value = await Promise.race([
                Promise.resolve().then(() => callback(tx)),
                channel.complete.then(() => { throw failure("WORKER_PROTOCOL"); }),
            ]);
            if (channel.pending.size) throw failure("UNAWAITED_QUERY");
            channel.end("done");
            const result = await channel.complete;
            return operation === "read" ? value : { database: result.database, value };
        } catch (error) {
            channel.end("fail");
            try { await channel.complete; } catch {}
            throw error;
        } finally {
            active = false;
        }
    }
    return Object.freeze({
        async create(definition, context) {
            return connect("create", null, definition, context).complete;
        },
        async verify(database, definition, context) {
            await connect("verify", database, definition, context).complete;
        },
        read(database, callback, definition, context) {
            return scoped("read", database, callback, definition, context);
        },
        edit(database, callback, definition, context) {
            return scoped("edit", database, callback, definition, context);
        },
    });
}
