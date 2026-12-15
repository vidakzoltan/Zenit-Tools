# Database

**Status: candidate — initial PHP source, no approved release.**

Standard reference: STD-002. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

Connections, parameterized queries and transaction management.

Magyarul: Adatbázis-kapcsolatok, paraméterezett lekérdezések és tranzakciók.

The dependency-free PHP source offers a validated MySQL/MariaDB PDO connection,
strict named or positional parameter binding and an explicit transaction
boundary. Consumers supply credentials, statements, ownership checks and
schema policy. The SQLite WASM adapter for local packages belongs to STD-010.
The low-level prepared execution API also accepts existing PDO connections
and application-owned binding adapters without changing fetch behavior.
See [the versioned candidate contract](../../docs/standards/STD-002/README.md).
Composer metadata identifies the [source license](../../LICENSE).
A distribution release still requires approval.
