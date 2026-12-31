# Database

**Status: experimental · `zenit-tools/database` `0.2.0-rc.1`.**

Standard reference: STD-002. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

Connections, parameterized queries and transaction management.

Magyarul: Adatbázis-kapcsolatok, paraméterezett lekérdezések és tranzakciók.

The dependency-free PHP source offers a validated MySQL/MariaDB PDO connection,
strict named or positional parameter binding and an explicit transaction
boundary. Consumers supply credentials, statements, ownership checks and
schema policy. The SQLite WASM adapter for local packages belongs to STD-010.
The low-level prepared execution API also accepts existing PDO connections
and application-owned binding adapters without changing fetch behavior.
See [installation, compatibility and rollback](../../docs/standards/STD-002/README.md).
Composer metadata identifies the [source license](../../LICENSE).
The [manifest](../../review/database/manifest.tsv) pins all seven files.
Use PHP 8.2+ and PDO with a driver for your database.

A kísérleti kiadás PHP 8.2-től használható PDO-val. MySQL és MariaDB esetén
a `pdo_mysql` bővítmény szükséges. A meglévő kapcsolatot használó
`PreparedExecution` önállóan is átvehető a teljes licenccel.
