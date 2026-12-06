# STD-002 — Database, candidate v0.2 contract

## Purpose and API

`packages/database` provides PHP 8.2+ classes in the
`ZenitTools\Database` namespace. The source has no nonstandard runtime package
dependencies and requires PDO; connecting to MySQL/MariaDB requires pdo_mysql.
`ConnectionFactory::mysqlDsn(target)` validates `host`, integer `port` in
1..65535, `name` and `charset`; `connect(target, username, password)` creates a
PDO connection with exceptions, associative fetches, native prepares and
multi-statements disabled when the driver supports that option.
`ParameterBindings::normalize(parameters)` accepts either named keys with an
optional leading colon or positional keys. Duplicate names and mixed styles
fail. It does **not** parse or rewrite SQL. `Queries(pdo)` exposes
`statement(sql, parameters)`, `one`, `all` and `affected`; PDO handles SQL
placeholder parsing. `Transactions::run(pdo, callback)` owns one transaction,
commits on success and rolls back on failure. Nesting is rejected.

The caller supplies the target, credentials, SQL, approved schema, isolation
policy and authorization. No default database, time zone, connection caching,
retry, tenant selection or fallback is implicit. Never pass an untrusted
identifier or SQL string as a bound value. Driver failures propagate; the
consumer maps them to safe public errors. PHP sessions, central accounts and
license queries are outside this package. The browser-side SQLite WASM engine
for ZIP packages remains STD-010, with a different connection and transaction
interface; no shared PDO or server-side user workspace is assumed.

## Compatibility and adoption

The current PHP source is a candidate, not an approved release. Its proposed
contract revision is 0.2; no registry package/version or distribution manifest
has been set. The consumer can require this package independently via Composer
once licensing and release are approved. Until then, application integrations
must not claim a pinned released dependency. Each consumer adapter keeps its
own credential lookup, central/local DB separation, SQL dialect and schema
checks. Adoption requires a MySQL/MariaDB integration test for connection,
transactions, privilege failures and prepared queries, plus a clean independent
Composer install. The synthetic inventory/ledger contract test covers the
driver-independent behaviors using pdo_sqlite; it is not MySQL validation.

## Incremental adoption on an existing connection

`PreparedExecution::run($pdo, $sql, $parameters, $adaptParameters = null)`
prepares the original SQL, invokes an optional trusted
`callable(string, array): array` once with the original input, executes the
bindings, and returns the original PDOStatement. With no adapter, bindings are
passed unchanged. Existing fetch mode, connection and transaction ownership
remain with the caller. PDO and adapter exceptions propagate unchanged.
Silent PDO failures are explicit `PDO_PREPARE_FAILED` or `PDO_EXECUTE_FAILED`
exceptions without SQL or parameters in their messages. The helper does not
parse SQL, interpolate values, change attributes, connect, commit or retry.

A DEV pilot may use only this file with an existing application PDO and
its existing binding policy. `Queries` still uses the stricter
`ParameterBindings` policy. A pilot of this small seam is not adoption of
the connection factory or transaction API, nor proof of production MySQL behavior.
Run `php packages/database/tests/prepared-execution.php` for the isolated
execution contract.

## Magyar összefoglaló

A közös PHP-kód ellenőrzött PDO célparamétereket, paraméterkötést és egyetlen
tranzakcióhatárt ad. A kapcsolati adatokat, a lekérdezéseket, a felhasználói
jogosultságot és az adatbázissémát az alkalmazás adja. A `.zkny` csomag
SQLite WASM kapcsolata az STD-010 külön szerződése. Az első kód jelölt,
nem kiadott csomag.

A `PreparedExecution` külön is bevezethető: meglévő PDO-kapcsolaton futtatja
a paraméterezett utasítást, a helyi paraméterkezelés és eredményolvasás
megtartásával. Nem választ adatbázist, nem nyit tranzakciót és nem készít SQL-t.
