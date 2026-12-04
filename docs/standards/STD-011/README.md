# STD-011 — Transactional mutation receipts, candidate v0.1 contract

`packages/audit` is independent PHP 8.2+ source requiring PDO. A consumer
provides a business connection, an existing table with a unique request ID,
64-character lowercase payload digest and nullable JSON result, and a
callable that writes the business change **and its own audit events**.
`ReceiptIdentity::fingerprint(operation, payload)` hashes normalized JSON;
associative keys are sorted recursively but list order is retained. The
consumer must give the same semantic operation/payload for preview and apply.
`MutationReceipts::apply(pdo, ledger, requestId, digest, work)` begins one
transaction, reserves the ID, runs the mutation, stores its result and commits
as a unit. Repeating the same ID/digest returns the stored result without
executing `work`. Different digest, missing/incomplete prior result, invalid
ID, nested transaction or storage failure rejects the call. A failed operation
rolls back both business data and the reservation.

`PdoReceiptLedger` maps consumer table and column names after strict identifier
validation. It uses row locking on MySQL/MariaDB and a separate SQLite mode
for synthetic tests or SQLite consumer adapters; database selection and schema
creation remain the consumer's task. The ID column must be unique, the
connection must be the same as the business mutation (checked by the receipt
coordinator), and the consumer must
not manually commit or perform nontransactional side effects inside `work`.
The host handles deadlock retries using the original request ID and payload,
and only after verifying the previous outcome. No HTTP, OAuth, approval-token
policy or audit event schema is bundled. JSON results must not contain secrets.

The first tests use two unrelated synthetic SQLite applications with distinct
ledger shapes. Production MySQL/MariaDB integration must test concurrent
requests, deadlocks, uncertain acknowledgement and the exact application audit
log before replacing an existing MCP writer. Candidate status means no release
identity, artifact manifest, approved license or consumer adoption exists.

## Magyar összefoglaló

A kérésazonosító, a normalizált tartalom lenyomata, az üzleti változás, annak
alkalmazássaját naplója és az eredménynyugta ugyanabban a tranzakcióban
véglegesül. Az ismételt kérés az előző eredményt adja vissza; eltérő tartalom
vagy bizonytalan korábbi eredmény esetén a művelet elutasítandó. A tényleges
naplóforma, a jóváhagyás, az OAuth és az adatbázistábla az alkalmazásé.
