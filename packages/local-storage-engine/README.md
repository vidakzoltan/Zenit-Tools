# Local storage engine

**Status: candidate. Initial engine implementation for development and review.**

Standard reference: STD-010. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

The [source entrypoint](src/index.js) is a native JavaScript module with no runtime package dependencies. It runs with `Blob`, `structuredClone` and Web Crypto `randomUUID()`. Consumers provide format and database adapters. The included save target keeps snapshots in memory for development and testing.

```js
import { LocalStorageEngine, createMemoryTarget } from "./src/index.js";

const engine = new LocalStorageEngine({ format: formatAdapter, database: databaseAdapter });
const workspace = await engine.create(definition);
const target = createMemoryTarget();
await engine.edit(workspace, (transaction, files) => {
    files.add(attachmentPath, attachmentBlob);
});
const identity = await engine.save(workspace, target);
const { archive } = engine.backup(workspace);
engine.close(workspace);
```

`definition` comes from the application. In the example the adapters and attachment are supplied by the host. `validate` reports container or application validation, and `open` and `restore` require application validation. The engine copies the definition when opening a workspace. The same package UUID can have only one open workspace per application in each engine instance. Use a separate instance per user scope and close its workspaces when they are no longer in use.

## Adapter contract

The asynchronous adapter calls may also return values synchronously. The optional engine operation options are `signal` and `onProgress`. Format and database adapters receive both and the engine's `maxBytes`. The current default is 64 MiB per archive and 64 MiB for all expanded workspace files combined. This limit is for the in-memory implementation. The format's own limits still apply.

| Adapter method | Responsibility |
|---|---|
| `format.read(archive, definition, context)` | Verify the bounded container and its integrity before returning `{ manifest, integrityDigest }`. With a definition, return the staged `database` Blob and `attachments` Map as well. The digest identifies the verified integrity list. |
| `format.checkLayout({ database, attachments }, definition, context)` | Validate attachment paths, presence of required files and profile limits before activation or edit commit. |
| `format.write({ packageId, revision, database, attachments }, definition, context)` | Produce a Blob with the requested identity and exact snapshot bytes. The engine independently calls the read and database checks on the returned archive before committing it. |
| `database.create(definition, context)` | Initialize a trusted application schema and return `{ database, attachments }`. |
| `database.verify(database, definition, context)` | Validate the supplied snapshot using a restricted read-only database check and trusted application rules. |
| `database.read(database, callback, definition, context)` | Invoke the callback once with a read-only transaction. Return its result and close the transaction when it settles. |
| `database.edit(database, callback, definition, context)` | Run the callback once in a write transaction over a staged copy and return `{ database, value }` only on success. Never mutate the input snapshot. |
| `target.commit(expected, candidate)` | Atomically compare the verified current identity with `expected` (or check absence for `null`). Publish `candidate` and return `saved`, or return `conflict` or `unknown`. |
| `target.readIdentity(context)` | Return the verified target identity or `null` for confirmed absence. An unreadable or unverifiable target throws. |

`read` and `edit` take a callback receiving the database adapter's transaction and an attachment interface. It provides `get` and `list`. Edit also provides `add` and `remove`. The engine only replaces the working database and attachments after both adapter checks pass. Use `state` to read the confirmed archive revision, dirty state and uncertain-save state.

`save` uses conditional replacement. An imported archive can first use `adopt(workspace, emptyTarget)` to copy its verified revision into an empty managed target. After an uncertain commit, `resolveSave` reads the target before confirming, retrying the same candidate or reporting a revision conflict. `saveAs` produces a fork with an independent identity. `backup` returns the last confirmed archive. `restore` creates a new workspace from a validated backup.

The candidate ZIP adapter and managed OPFS target are available on main. The memory target coordinates writers that share the same target object during one session. A candidate worker transport for SQLite is described below. Browser validation remains open.

## Ellenőrzés és használat

A motor közös munkaterület-kezelést, tranzakcióhoz kötött szerkesztést, ellenőrzött mentést, exportot és visszaállítást ad. Az alkalmazás saját definíciót és adaptereket ad hozzá. A 64 MiB-os keret külön érvényes az archívumra és a teljes kibontott munkapéldányra. A ZIP-adapter, a SQLite WASM-adapter, a worker-kapcsolat és a kezelt OPFS-mentési cél jelölt megvalósítás. Böngészőben, tartós tárhellyel még külön ellenőrzendők.

Node.js 24 és Python 3 mellett a repó gyökeréből futtatható a `node --test packages/local-storage-engine/tests/*.test.js`. A két szintetikus profil valódi ZIP- és SQLite-fájlokon halad végig. A tesztadapterek kizárólag ellenőrzött példákat kezelnek.

[Engine API draft / Motor-API-tervezet](../../docs/standards/STD-010/engine-api.md)

## Managed OPFS target (candidate)

`createOpfsTarget({ applicationId, userScope, targetId, verifyArchive })` stores a verified archive in the origin's private filesystem using a hashed scope and Web Locks. `verifyArchive(blob, context)` must return the fully application-verified identity (e.g. from engine.validate). `read()` returns the verified archive and identity, or null for confirmed absence. Writes check the current identity under the exclusive lock, stage via createWritable and verify readback. A failed initial write may leave an invalid placeholder: this is not treated as absence and requires explicit recovery. A thrown or unknown close is resolved by the engine's readback protocol. No promise of cross-origin or arbitrary external-writer coordination; arbitrary same-origin code is not isolated by the hashed name. If capabilities are missing, do not claim persistence. Browser-real quota/crash/cross-tab tests remain open; current tests use a deterministic fake platform.

## SQLite WASM adapter (candidate)

`createSqliteWasmAdapter({sqlite3, schemas})` accepts a host-provided SQLite WASM runtime and trusted registry keyed by schema ID + @ + version. Each entry supplies trusted DDL (never imported SQL) and optional initial attachments. It checks SQLite identity, exact sqlite_schema, integrity and FKs; uses trusted_schema OFF, defensive mode, bounded progress/rows/pages and SQL authorizer; read and edit expose scoped all/get/run with bound positional values. Write transactions stage independent in-memory snapshots. Only a fixed function allowlist and known schema objects are allowed; app SQL must be trusted, not user-provided. The engine compares verified archive bytes against the original staged snapshot before commit.

## SQLite worker transport (candidate)

The application creates an origin-local **module Worker** and initializes it with its pinned SQLite runtime and trusted schema registry. Inside the worker, call `installSqliteWorkerHost({databaseAdapter: createSqliteWasmAdapter({sqlite3, schemas})})`. On the main thread, pass `createSqliteWorkerAdapter({worker})` to `LocalStorageEngine`. The transport uses a fresh transferred `MessagePort` for each database operation. The definition and snapshots cross that port, while application callback values and attachment access stay in the caller. The two synthetic profiles are exercised in a real Node worker in CI.

Every `tx.all`, `tx.get` and `tx.run` call through this adapter returns a Promise. Await queries before returning from an `engine.read` or `engine.edit` callback. The transaction closes after the callback; a failed callback rolls back the staged write. The worker caps the requested database bytes and uses operation timeouts. A synchronous SQLite call can delay delivery of cancellation and timer messages until it yields, so the host must also enforce a worker lifetime and resource policy. Do not construct the worker URL, import code, schema or SQL from an opened package. The transport does not fetch or bundle a runtime.

Ez a kapcsolat alkalmazásfüggetlen: a `.zkny` fájlhoz a KNY adja a saját megbízható definícióját, sémáját és worker-belépési pontját. Más alkalmazás ugyanazt a motort más definícióval használhatja. A böngészős valódi worker-, OPFS-, kvóta- és megszakítási próbák még hiányoznak; a jelenlegi Node worker teszt nem minősül kiadási bizonyítéknak.

The test-only Node runtime is pinned to @sqlite.org/sqlite-wasm@3.54.1-build1 (Apache-2.0 npm wrapper, SQLite WASM upstream); no package is vendored or automatically fetched by the application. Runtime version, provenance, lock/hash, notices and browser worker resource isolation are release gates. Sources: https://sqlite.org/wasm/doc/tip/api-c-style.md and https://www.sqlite.org/c3ref/deserialize.html.
