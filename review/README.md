# Candidate review / Kiadás előtti ellenőrzés

[Exact files](candidate.tsv) · [SHA-256](candidate.sha256) · [CycloneDX inventory](bom.json) · [Versions and allowlist](packages.json) · [License](../LICENSE)

The MCP proposal adds eight sources and a descriptor to the original 35 runtime files,
14 package descriptors and the complete source license in JSON. STD-010 uses
two packages. The aggregate packet is a proposal. Only the separate
[bootstrap manifest](../release/manifest.tsv) identifies a release.
Review each file list together with its source commit and exact digest.

## STD-002 · Database 0.2.0-rc.1

The [database proposal](database/manifest.tsv) contains the license, Composer
descriptor and five runtime files. Check its [digest](database/manifest.sha256)
and [CycloneDX inventory](database/bom.json) against the
[reviewed source](https://github.com/vidakzoltan/Zenit-Tools/commit/08bc9296aad0531f23e88a10a030b7a5fadf7a0b).
Run `python3 tools/database_candidate.py` to reproduce the standalone snapshot
in a temporary directory. PHP 8.2+ and PDO are required. The optional
[MySQL test](../docs/standards/STD-002/README.md#optional-mysql-integration-test)
also needs pdo_mysql and an isolated fixture.

Az STD-002 hétfájlos [javaslata](database/manifest.tsv) külön jóváhagyásra vár.
Az érvényes kiadási jegyzék továbbra is csak az STD-001-et tartalmazza.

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
