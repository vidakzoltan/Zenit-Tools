# STD-002 — Database, experimental `0.2.0-rc.1`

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

With a silent PDO driver, a false return from begin or commit raises
`PDO_BEGIN_FAILED` or `PDO_COMMIT_FAILED`. The callback runs only after a
successful begin. The result is returned only after a successful commit.
A failed commit rolls back any still-active transaction. A false return from
rollback raises `PDO_ROLLBACK_FAILED` with the original error as its cause.
Discard the connection if rollback fails. The callback must leave transaction
control to the wrapper and avoid statements that commit implicitly.

The caller supplies the target, credentials, SQL, approved schema, isolation
policy and authorization. No default database, time zone, connection caching,
retry, tenant selection or fallback is implicit. Never pass an untrusted
identifier or SQL string as a bound value. Driver failures propagate; the
consumer maps them to safe public errors. PHP sessions, central accounts and
license queries are outside this package. The browser-side SQLite WASM engine
for ZIP packages remains STD-010, with a different connection and transaction
interface; no shared PDO or server-side user workspace is assumed.

## Compatibility and adoption

The experimental release `zenit-tools/database` `0.2.0-rc.1` uses the
[reviewed source](https://github.com/vidakzoltan/Zenit-Tools/tree/08bc9296aad0531f23e88a10a030b7a5fadf7a0b).
The [inventory](../../../review/database/bom.json) lists the platform requirements
and BSL-1.0 license. There are no external library dependencies.

1. Check the SHA-256 of [the seven-file manifest](../../../review/database/manifest.tsv)
   against `077abc1359cbbbff48084b1e359885b2f930307a9332d8d91a95743a771afcba`.
   Run `sha256sum -c review/database/manifest.tsv` from the repository root.
2. Copy the listed `packages/database` files with their relative paths. Save the
   complete `text` from `json/standards/source-license.json` as `LICENSE` next to
   the Composer descriptor. Its original description retains the word
   `candidate` to preserve the approved bytes.
3. For an independent Composer installation, use a local `path` repository,
   set `options.versions` to `{"zenit-tools/database":"0.2.0-rc.1"}` and require
   that exact version. See [the installation test](../../../tests/test_candidate_review.py).
4. Restore the previous adapter and version lock together to roll back.
   Keep the previous runtime files until the old caller is active.

Each consumer adapter keeps its own credential lookup, central/local DB separation, SQL dialect and schema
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

A consumer may load only `src/PreparedExecution.php` with an existing PDO,
its own binding policy and the complete license. This single file uses PHP 7.1
syntax. The full Composer package requires PHP 8.2+. `Queries` uses the stricter
`ParameterBindings` policy. Test the connection factory and transaction API
separately before deploying them.
Run `php packages/database/tests/prepared-execution.php` for the isolated
execution contract.

## Optional MySQL integration test

Use an isolated MySQL instance on a dedicated loopback port above 1023,
excluding 3306. In a disposable database named `zt_std002_fixture`, create an
empty `restricted_example` table with an integer `id`. Give the local
`zt_fixture` account only `CREATE TEMPORARY TABLES` on this database.
Set `STD002_TEST_PORT` and `STD002_TEST_PASSWORD` for the test process and
run `php packages/database/tests/mysql.php`. The test expects access to
the restricted table to fail. All test writes use a connection-local temporary
InnoDB table. It also checks native prepares, multi-statement rejection,
transaction commit and rollback after a duplicate key. Destroy the fixture
after testing. Application-specific database adapters require separate checks.

## Magyar összefoglaló

A közös PHP-kód ellenőrzött PDO célparamétereket, paraméterkötést és egyetlen
tranzakcióhatárt ad. A kapcsolati adatokat, a lekérdezéseket, a felhasználói
jogosultságot és az adatbázissémát az alkalmazás adja. A `.zkny` csomag
SQLite WASM kapcsolata az STD-010 külön szerződése. A `zenit-tools/database`
`0.2.0-rc.1` kísérleti kiadás PHP 8.2-től használható PDO-val. Ellenőrizze
a fenti jegyzék lenyomatát és a hét fájlt. Tartsa meg a teljes BSL-1.0
licencet. Visszaállításkor együtt állítsa vissza az előző adaptert,
a hozzá tartozó forrást és a verziórögzítést.

A `PreparedExecution` külön is bevezethető: meglévő PDO-kapcsolaton futtatja
a paraméterezett utasítást, a helyi paraméterkezelés és eredményolvasás
megtartásával. Nem választ adatbázist, nem nyit tranzakciót és nem készít SQL-t.

A tranzakciókezelő a PDO `false` visszatérését is hibaként kezeli. Csak
sikeres véglegesítés után ad vissza eredményt. Ha a visszagörgetés is
sikertelen, az eredeti hiba az új kivétel előzményében marad meg.
Az elkülönített MySQL-próba helyi tesztpéldányon ellenőrzi a korlátozott
jogosultságot és az ideiglenes InnoDB-táblán végzett műveleteket.
