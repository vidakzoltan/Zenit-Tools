# Bootstrap

**Status: experimental · zenit-tools/bootstrap 0.1.0-rc.1 · PHP >=7.1 · BSL-1.0**

Standard reference: STD-001. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

Application initialization and dependency checks.

Magyarul: Alkalmazásindítás és függőségek ellenőrzése.

The [startup preflight contract](../../docs/standards/STD-001/README.md)
checks declared files and extensions without executing them. It contains no
application, framework, or hosting dependency.

Run `php packages/bootstrap/tests/contract.php` and
`python3 tools/bootstrap_candidate.py` from the repository root.
The [distribution manifest](../../review/bootstrap/manifest.tsv) covers the PHP source,
Composer descriptor and full license. See [installation and rollback](../../docs/standards/STD-001/README.md#installation).

A kísérleti kiadás három fájlját a [jegyzék lenyomata](../../review/bootstrap/manifest.sha256)
azonosítja. A [telepítési útmutató](../../docs/standards/STD-001/README.md#telepítés)
az önálló használatot és a visszaállítást is leírja.
