/**
 * Install inside a host-owned module worker. The host supplies the pinned
 * SQLite runtime and trusted schemas through createSqliteWasmAdapter().
 * Only the application origin can construct this worker; no network or
 * application-specific schema is loaded by the transport.
 */
export function installSqliteWorkerHost({
    scope = globalThis, databaseAdapter, maxBytes = 64 * 1024 * 1024,
    sessionTimeoutMs = 120_000,
}) {
    if (typeof scope?.addEventListener !== "function" || !Number.isSafeInteger(maxBytes) || maxBytes < 1 ||
        !Number.isSafeInteger(sessionTimeoutMs) || sessionTimeoutMs < 1 ||
        ["create", "verify", "read", "edit"].some(name => typeof databaseAdapter?.[name] !== "function")) {
        throw new TypeError("A worker event source and a trusted database adapter are required");
    }
    const errorResult = (port, code) => {
        try { port.postMessage({ type: "complete", ok: false, error: { code } }); } catch {}
    };
    async function handle({ data }) {
        const port = data?.port;
        if (typeof port?.postMessage !== "function" || typeof port?.close !== "function") return;
        const controller = new AbortController();
        let timer;
        const context = {
            signal: controller.signal,
            maxBytes: Number.isSafeInteger(data.maxBytes) && data.maxBytes > 0
                ? Math.min(data.maxBytes, maxBytes) : maxBytes,
            onProgress(value) { port.postMessage({ type: "progress", value }); },
        };
        const queue = [];
        let notify = null;
        port.onmessage = event => {
            if (event.data?.type === "cancel") controller.abort();
            queue.push(event.data);
            if (notify) { const wake = notify; notify = null; wake(); }
        };
        port.start?.();
        const next = async () => {
            if (!queue.length) await new Promise(resolve => { notify = resolve; });
            return queue.shift();
        };
        timer = setTimeout(() => {
            controller.abort();
            queue.push({ type: "cancel" });
            if (notify) { const wake = notify; notify = null; wake(); }
            try { port.postMessage({ type: "timeout" }); } catch {}
        }, sessionTimeoutMs);
        async function transaction(tx, writable) {
            port.postMessage({ type: "ready" });
            for (;;) {
                const request = await next();
                if (controller.signal.aborted) throw new Error("Cancelled");
                if (request?.type === "cancel") {
                    controller.abort();
                    throw new Error("Cancelled");
                }
                if (request?.type === "fail") throw new Error("Consumer callback failed");
                if (request?.type === "done") return;
                if (request?.type !== "query" || !Number.isSafeInteger(request.id)) {
                    throw new TypeError("Invalid worker transaction message");
                }
                const { id, method, sql, params } = request;
                try {
                    if (!(["all", "get", "run"].includes(method)) || (!writable && method === "run") ||
                        typeof sql !== "string" || !Array.isArray(params)) {
                        throw new TypeError("Invalid worker query");
                    }
                    const value = await tx[method](sql, params);
                    port.postMessage({ type: "queryResult", id, ok: true, value });
                } catch {
                    port.postMessage({ type: "queryResult", id, ok: false, error: { code: "SQLITE_QUERY_FAILED" } });
                }
            }
        }
        try {
            const { operation, database, definition } = data;
            if (operation === "create") {
                const result = await databaseAdapter.create(definition, context);
                port.postMessage({ type: "complete", ok: true, result });
            } else if (operation === "verify") {
                await databaseAdapter.verify(database, definition, context);
                port.postMessage({ type: "complete", ok: true });
            } else if (operation === "read") {
                await databaseAdapter.read(database, tx => transaction(tx, false), definition, context);
                port.postMessage({ type: "complete", ok: true });
            } else if (operation === "edit") {
                const result = await databaseAdapter.edit(database, tx => transaction(tx, true), definition, context);
                port.postMessage({ type: "complete", ok: true, result: { database: result.database } });
            } else {
                errorResult(port, "INVALID_WORKER_REQUEST");
            }
        } catch {
            errorResult(port, controller.signal.aborted ? "CANCELLED" : "SQLITE_OPERATION_FAILED");
        } finally {
            clearTimeout(timer);
            port.close();
        }
    }
    const listener = event => { void handle(event); };
    scope.addEventListener("message", listener);
    return () => scope.removeEventListener?.("message", listener);
}
