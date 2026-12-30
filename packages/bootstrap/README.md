# Bootstrap

**Status: candidate — initial PHP source, no approved release.**

Standard reference: STD-001. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

Application initialization and dependency checks.

Magyarul: Alkalmazásindítás és függőségek ellenőrzése.

The [startup preflight contract](../../docs/standards/STD-001/README.md)
checks declared files and extensions without executing them. It contains no
application, framework, or hosting dependency.

Run `php packages/bootstrap/tests/contract.php` and
`python3 tools/bootstrap_candidate.py` from the repository root.
The [standalone review](../../review/bootstrap/manifest.tsv) covers the PHP
source, Composer descriptor and full license. Approval is pending.

Az önálló kiadási jelölt három fájlját a
[jegyzék lenyomata](../../review/bootstrap/manifest.sha256) azonosítja.
