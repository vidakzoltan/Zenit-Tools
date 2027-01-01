# Shared packages / Közös csomagok

This is the source root for independently consumable, application-agnostic packages. The directory list links to implementations and design documents. The [coverage table](../docs/standards/SOURCE-STATUS.md) identifies implementations and documentation-only directories. [Bootstrap](bootstrap/README.md) `0.1.0-rc.1`, [database](database/README.md) `0.2.0-rc.1`, [configuration](configuration/README.md) `0.1.0-rc.1`, [authentication](authentication/README.md) `0.1.0-rc.1` and [session](session/README.md) `0.1.0-rc.1` are experimental releases.

| Directory | Standard reference | Purpose |
|---|---|---|
| [bootstrap/](bootstrap/README.md) | STD-001 | Bootstrap |
| [database/](database/README.md) | STD-002 | Database |
| [configuration/](configuration/README.md) | STD-003 | Configuration |
| [authentication/](authentication/README.md) | STD-004 | Authentication |
| [session/](session/README.md) | STD-005 | Session |
| [authorization/](authorization/README.md) | STD-006 | Authorization |
| [security/](security/README.md) | STD-007 | Security |
| [licensing/](licensing/README.md) | STD-008 | Licensing |
| [error-handling/](error-handling/README.md) | STD-009 | Error handling |
| [package-format/](package-format/README.md) | STD-010 | Package format |
| [local-storage-engine/](local-storage-engine/README.md) | STD-010 | Local storage engine |
| [audit/](audit/README.md) | STD-011 | Audit |
| [mcp/](mcp/README.md) | STD-012 | MCP |
| [demo/](demo/README.md) | STD-013 | Demo |
| [maintenance-mode/](maintenance-mode/README.md) | STD-014 | Maintenance mode |
| [file-transfer/](file-transfer/README.md) | STD-015 | File transfer |
| [document-engine/](document-engine/README.md) | STD-016 | Document engine |
| [import-engine/](import-engine/README.md) | STD-017 | Import engine |
| [export-engine/](export-engine/README.md) | STD-018 | Export engine |
| [master-data/](master-data/README.md) | STD-019 | Master data |
| [bulk-operations/](bulk-operations/README.md) | STD-020 | Bulk operations |
| [backup-restore/](backup-restore/README.md) | STD-021 | Backup and restore |
| [theme/](theme/README.md) | STD-022 | Theme |
| [ui-components/](ui-components/README.md) | STD-023 | UI components |
| [lists-search/](lists-search/README.md) | STD-024 | Lists and search |
| [user-preferences/](user-preferences/README.md) | STD-025 | User preferences |
| [localization/](localization/README.md) | STD-026 | Localization |
| [error-reporting/](error-reporting/README.md) | STD-027 | Error reporting |
| [workspace/](workspace/README.md) | STD-028 | Workspace |
| [schema-compatibility/](schema-compatibility/README.md) | STD-029 | Schema compatibility |
| [data-quality/](data-quality/README.md) | STD-030 | Data quality |
| [pwa-offline/](pwa-offline/README.md) | STD-031 | PWA and offline |
| [chart-diagram-engine/](chart-diagram-engine/README.md) | STD-032 | Chart and diagram engine |
| [password-management/](password-management/README.md) | STD-033 | Password management / Jelszókezelés |

Each directory has a short bilingual README. Source, tests and Composer/npm metadata exist only where an implementation has begun. No fictitious entrypoint or empty runtime package is published. Actual package boundaries are subject to source audit and documented change review.

A bootstrap, a database, a configuration, az authentication és a session csomag kiadása kísérleti. A többi könyvtár a jelöltek terveit és elérhető forrásait tartalmazza. A [mappaszerkezet](../docs/architecture/repository-layout.md) és a [standardkatalógus](../docs/standards/STANDARD-CATALOG.md) rögzíti az elnevezéseket és a felelősségi köröket.
