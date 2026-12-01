# Shared packages / Közös csomagok

This is the source root for independently consumable, application-agnostic packages. It contains no implemented package yet.

The package directory name describes its function (for example `database`, `configuration`, `package-format`, `local-storage-engine`), not its STD identifier. Create a package only with real reviewed source and tests. The registry maps stable STD IDs to actual package entrypoints and contracts.

A typical package contains `src/`, `tests/`, `examples/`, `README.md`, and the appropriate standard package manifest (Composer or npm when applicable). Avoid a mandatory common framework, application-specific logic, branding, credentials or runtime service. Declare only necessary dependencies.

Magyarul: itt lesznek a tényleges, beszédes nevű közös programkódok. Üres motorvázat nem hozunk létre; az egyes csomagok az audit és implementáció során készülnek. Lásd a [repository layout](../docs/architecture/repository-layout.md) és a [standard catalog](../docs/standards/STANDARD-CATALOG.md) dokumentumokat.
