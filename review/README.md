# Candidate review / Kiadás előtti ellenőrzés

[Exact files](candidate.tsv) · [SHA-256](candidate.sha256) · [CycloneDX inventory](bom.json) · [Versions and allowlist](packages.json) · [License](../LICENSE)

This packet contains 35 runtime files from 14 packages for 13 standards, their
14 package descriptors and the complete source license in JSON. STD-010 uses
two packages. The aggregate packet is a proposal. The [bootstrap manifest](bootstrap/manifest.tsv)
and [database manifest](database/manifest.tsv) identify separate experimental releases.
The [active distribution](../release/manifest.tsv) matches the database manifest.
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

Az STD-002 [hét fájlját](database/manifest.tsv) tartalmazza a jelenlegi kiadás.
Az STD-001 háromfájlos jegyzéke és ellenőrzőösszege változatlan.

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
