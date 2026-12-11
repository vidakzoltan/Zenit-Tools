# Error handling

**Status: candidate — initial PHP source, no approved release.**

Standard reference: STD-009. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

Error codes, exceptions and safe diagnostics.

Magyarul: Hibakódok, kivételek és biztonságos diagnosztika.

The initial PHP 8.2+ component sends JSON errors and can log a fixed diagnostic
code. The browser JavaScript helper reads fetch JSON responses and maps
non-JSON HTTP errors to caller-supplied safe messages. Neither requires
application services or third-party packages.
See the [candidate contract](../../docs/standards/STD-009/README.md).
