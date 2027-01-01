# Candidate review / Kiadás előtti ellenőrzés

[Exact files](candidate.tsv) · [SHA-256](candidate.sha256) · [CycloneDX inventory](bom.json) · [Versions and allowlist](packages.json) · [License](../LICENSE)

The MCP proposal adds eight sources and a descriptor to the original 35 runtime files,
14 package descriptors and the complete source license in JSON. STD-010 uses
two packages. The aggregate packet is a proposal. [Bootstrap](bootstrap/manifest.tsv),
[database](database/manifest.tsv), [configuration](configuration/manifest.tsv),
[authentication](authentication/manifest.tsv) and [session](session/manifest.tsv)
have separate experimental releases. The [active distribution](../release/manifest.tsv)
matches the session manifest.
Review each file list together with its source commit and exact digest.

## STD-002 · Database 0.2.0-rc.1

The [database release](database/manifest.tsv) contains the license, Composer
descriptor and five runtime files. Check its [digest](database/manifest.sha256)
and [CycloneDX inventory](database/bom.json) against the
[reviewed source](https://github.com/vidakzoltan/Zenit-Tools/commit/08bc9296aad0531f23e88a10a030b7a5fadf7a0b).
Run `python3 tools/database_candidate.py` to reproduce the standalone snapshot
in a temporary directory. PHP 8.2+ and PDO are required. The optional
[MySQL test](../docs/standards/STD-002/README.md#optional-mysql-integration-test)
also needs pdo_mysql and an isolated fixture.

Az STD-002 [hét fájlja](database/manifest.tsv) külön ellenőrizhető.
Az STD-001 háromfájlos jegyzéke és ellenőrzőösszege változatlan.

## STD-003 · Configuration 0.1.0-rc.1

The [configuration release](configuration/manifest.tsv) includes the complete
license, the Composer descriptor and one PHP class from the
[reviewed commit](https://github.com/vidakzoltan/Zenit-Tools/commit/db659f01538fd5c0ba7a907a47be1fac93fc820d).
Compare its [SHA-256](configuration/manifest.sha256) and
[CycloneDX inventory](configuration/bom.json) with the
[PHP 7.1+ contract](../docs/standards/STD-003/README.md).

Run `python3 tools/configuration_candidate.py` from the repository root.
It creates a temporary copy and verifies its exact contents against the
external manifest. Run `python3 -m unittest discover -s tests -p test_configuration_candidate.py -v`
for the standalone PHP consumer and the modified-file checks. The full suite
also installs the same payload with Composer when PHP and Composer are available.

Az STD-003 saját jegyzéke továbbra is elérhető. A fenti
parancs az eredeti három fájlt ideiglenes könyvtárban ellenőrzi. Az alkalmazások
külön vehetik át a rögzített verziót.

## STD-004 · Authentication 0.1.0-rc.1

The [authentication release](authentication/manifest.tsv) contains the complete
license, the Composer descriptor and `Authentication.php` from the
[reviewed commit](https://github.com/vidakzoltan/Zenit-Tools/commit/e210c164ee43d916a9264f6bf6b6c514c6b2da74).
Check its [SHA-256](authentication/manifest.sha256), [CycloneDX inventory](authentication/bom.json)
and [PHP 7.1+ contract](../docs/standards/STD-004/README.md).
The provider verifies the credentials or SSO proof. The class checks the
identity returned by that provider.

Run `python3 tools/authentication_candidate.py` from the repository root.
Use `python3 -m unittest discover -s tests -p test_authentication_candidate.py -v`
to check the isolated PHP consumer, exact file list and handling of changed files.
The full suite also installs the released package with Composer when both
PHP and Composer are available.

Az STD-004 háromfájlos kísérleti kiadása külön ellenőrizhető. A szolgáltató
igazolja a belépési adatokat vagy az SSO-bizonyítékot. Az osztály a kapott
azonosítókat, az aktív állapotot és a lejáratot vizsgálja.

## STD-005 · Session 0.1.0-rc.1

The [session release](session/manifest.tsv) contains the full BSL-1.0
license, the Composer descriptor and `SessionLifecycle.php` from the
[reviewed source](https://github.com/vidakzoltan/Zenit-Tools/commit/72bc5cfabbd9fdcb82d3afbb9525c63a197caf97).
Check the [digest](session/manifest.sha256), [CycloneDX inventory](session/bom.json)
and [session contract](../docs/standards/STD-005/README.md).
The package requires PHP 7.1+ and the native session extension.
The host supplies the session name, storage, cookie scope and deadlines.
It also expires the browser cookie on logout.

Run `python3 tools/session_candidate.py` from the repository root.
Run `python3 -m unittest discover -s tests -p test_session_candidate.py -v`
to check the three files, the inventory and a standalone PHP consumer.
The consumer tests session rotation, reuse of retired identifiers and the
exact expiration boundary. The full suite also checks a fresh Composer install.

Az STD-005 kísérleti kiadása a PHP beépített munkamenet-kezelését
használja. A próba ellenőrzi az indítást, az azonosítócserét, a lejárat
pontos határát és a kijelentkezést. A munkamenet nevét, tárolóját, a süti
hatókörét és az időkorlátot a hívó alkalmazás állítja be. A böngésző
sütijét is az alkalmazás járatja le. Az aktív jegyzék az STD-005 három fájlját tartalmazza.

## Combined review / Összesített ellenőrzés

Run `python3 tools/review_candidates.py` from a clean LF checkout. The command
checks license coverage, reference paths, package metadata, a narrow private-key
and token scan, SHA-256 and reproducibility. Use `--write-review` only after
reviewing a source or allowlist change. The tool writes only here. Run the
repository tests and the [isolated installation check](../tests/test_candidate_review.py)
with PHP, Composer and Node available. The integration fixture for file transfer
uses a loopback server and requires pyftpdlib, OpenSSL and a TLS-capable PHP cURL
build. See [the file transfer guide](../packages/file-transfer/README.md).

Only project-owned source is bundled. Runtime extensions are listed per PHP
package. The host supplies database drivers, platform APIs and any SQLite WASM
runtime. The pinned SQLite WASM test dependency, test fixtures and third-party
runtimes are excluded. Check host licenses, full source review, compatibility,
independent consumers and deployment policy separately before publication.
Keep the full license with each redistributed source package.

A fájllista kizárólag felülvizsgálatra készült. A pontos Git-azonosítóhoz és a
jegyzék SHA-256 lenyomatához külön kiadási döntés tartozik. A forrásfájlok,
a függőségek vagy a csomaghatárok módosítása után a jegyzéket újra kell
ellenőrizni. A telepítés és a fogyasztók átállítása külön lépés.

[STD-001 standalone release](../docs/standards/STD-001/README.md)
has its own three-file manifest, digest and inventory. Its scope is independent
of the full candidate packet.

## STD-012 · MCP 0.1.0-rc.1

The combined inventory now covers 43 runtime files in 15 packages across 14 standards.
The [MCP proposal](mcp/manifest.tsv) contains eight PHP source files, the
Composer descriptor and the full license. Compare the [digest](mcp/manifest.sha256)
and [CycloneDX inventory](mcp/bom.json) with the
[reviewed source](https://github.com/vidakzoltan/Zenit-Tools/commit/d809611572a8dea4b25604e3c7aefd724a43133a).
Run `python3 tools/mcp_candidate.py` and
`python3 -m unittest discover -s tests -p test_mcp.py -v` to stage and test
the [standalone contract](../docs/standards/STD-012/README.md) with PHP 8.2+
and JSON. The full suite also exercises an independent Composer installation
when Composer and PHP are available.

Az STD-012 önálló, tízfájlos csomagjelöltje külön jóváhagyásra vár.
Az ellenőrzés ideiglenes könyvtárban fut. Az aktív kiadási jegyzéket érintetlenül hagyja.
