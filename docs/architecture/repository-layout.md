# Repository layout / Repository-szerkezet

Status: approved structural direction, pre-implementation baseline.

| Location | Responsibility / Felelősség |
|---|---|
| `packages/` | Shared source packages / közös programkód |
| `assets/` | Reviewed reusable static resources / közös statikus erőforrás |
| `json/standards/` | Machine-readable standard registry / standardjegyzék |
| `json/schemas/` | Public JSON schemas / nyilvános JSON sémák |
| `docs/standards/` | Standard catalog, policies and specifications / műszaki dokumentáció |
| `docs/architecture/` | Architecture decisions and boundaries / architektúra |
| `docs/licensing/` | Licensing decisions and proposals / licencdokumentáció |
| `tests/` | Cross-package and contract tests / közös szerződéstesztek |
| `tools/` | Development and release tooling / fejlesztői eszközök |
| `release/` | Approved release manifest only when a release candidate exists / későbbi kiadási manifest |

## Naming and package boundaries

Use descriptive English kebab-case directory names. STD IDs identify contracts, not source files, packages or classes. PHP classes use PSR-4-compatible names; JS/TS modules and exported functions describe their responsibilities. The registry must map only verified package locations and entrypoints.

Illustrative future layout (not a claim of existing code):

```text
packages/
  database/
    src/
      ConnectionFactory.php
      QueryExecutor.php
      TransactionManager.php
    tests/
    examples/
    composer.json
    README.md
  package-format/
    src/
      package-reader.ts
      manifest-validator.ts
    tests/
    examples/
    package.json
    README.md
  local-storage-engine/
    src/
    tests/
    examples/
    package.json
    README.md
```

Other candidate names include bootstrap, configuration, authentication, session, authorization, security, licensing, error-handling, audit, mcp, document-engine, import-engine, export-engine and data-quality. Final boundaries follow consumer source audits; no empty package skeletons or fictitious entrypoints.

## Standalone by design

A third party can install a selected released package using a standard package manager or a documented standalone bundle. No Zenit application, account, database, domain, hosting provider or private deployment service is required. Necessary technology dependencies must be explicit, minimal, licensed and versioned. Consumer business rules, adapters, schemas, identities and themes remain consumer-owned. Clean-room installation and at least two independent synthetic consumer fixtures are required; stable requires independent consumer validation.

A Zenit-specific hosting deployment is only one distribution path. No application data belongs in release artifacts.

Magyar összefoglaló: a standardazonosító nyilvántartási hivatkozás; a forrás beszédes angol nevet kap. A tényleges csomagok külön-külön használhatók, a saját alkalmazások üzleti kódja nem kerül ide.
