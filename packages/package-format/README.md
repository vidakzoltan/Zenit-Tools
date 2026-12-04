# Package format

**Status: candidate — format draft and synthetic examples.**

Standard reference: STD-010. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

Independent ZIP-based format contract and validation components.

Magyarul: Implementációfüggetlen ZIP-csomagformátum és validálás.

See the [format draft](../../docs/standards/STD-010/package-format.md), the [Hungarian specification](../../docs/standards/STD-010/package-format.hu.md) and the [examples](examples/README.md). A candidate native JavaScript runtime adapter is now provided; no release artifact is approved.

## Candidate runtime adapter / Tervezet

`createZpfFormatAdapter()` exposes the STD-010 format adapter (`read`, `write`, `checkLayout`). It writes classic Stored ZIP and reads Stored/Deflate via native Blob, Web Crypto and DecompressionStream. It verifies structural layout, exact manifest, bounded expansion, CRC, SHA inventory and SQLite header. The database worker must still verify the SQLite schema and business data before activation. No networking or application-specific code. This in-memory implementation is not a streaming archive solution; production browser/large-package security, compatibility and memory tests remain mandatory. No approved release.

Test: `node --test packages/package-format/tests/*.test.js` (Node 24, Python 3 for independent ZIP/SQLite fixtures).
