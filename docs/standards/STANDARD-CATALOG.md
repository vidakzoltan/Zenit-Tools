# Standard catalog / Standardkatalógus

[Source coverage / Forráslefedettség](SOURCE-STATUS.md) lists runtime files and checks by standard.

All 32 entries are candidates; an initial source implementation exists for some,
but no released package is asserted here. See [registry](../../json/standards/registry.json)
for machine-readable identifiers and status. Package boundaries follow source audits.
The [non-UI contract map](../architecture/non-ui-contracts.hu.md) records backend
boundaries, including the distinct STD-010 local SQLite motor.

| STD-ID | English purpose | Magyar funkcionális leírás |
|---|---|---|
| STD-001 | Bootstrap: initialize runtime and dependencies | Alkalmazásindítás, környezet és függőségek ellenőrzése |
| STD-002 | Database: connections, parameterized queries, transactions | Adatbázis-kapcsolat, paraméterezett lekérdezések, tranzakciók |
| STD-003 | [Configuration](STD-003/README.md): validation and injected settings | Konfigurációs sémák, validálás, környezeti felülírások |
| STD-004 | [Authentication and SSO](STD-004/README.md): provider-neutral identity | Hitelesítés, bejelentkezés, identitásátadás |
| STD-005 | [Session](STD-005/README.md): lifecycle, expiry and revocation | Munkamenet, lejárat, megújítás, visszavonás |
| STD-006 | Authorization: resource and capability checks | Szerepkörök, jogosultságok, erőforrás-hozzáférés |
| STD-007 | CSRF, escaping and validation | Bemenetvalidálás, kontextusfüggő escaping, CSRF |
| STD-008 | License interface: provider-neutral entitlements | Licencjogok, lejárat és funkciókapuk |
| STD-009 | Error handling: safe diagnostics and error contracts | Egységes hibakódok, kivételek, diagnosztika |
| STD-010 | [Local storage and public package format](STD-010/README.md) | Nyilvános ZIP-csomagformátum és helyi tárolómotor |
| STD-011 | Audit and mutation receipts | Adatváltozások tranzakciós naplózása és nyugtái |
| STD-012 | Generic MCP and OAuth interfaces | MCP-protokoll, eszközregisztráció, OAuth és scope |
| STD-013 | Isolated demo environments | Elkülönített demó és szintetikus adatok |
| STD-014 | Maintenance state and access exceptions | Karbantartási állapot, tájékoztatás, ellenőrzött kivétel |
| STD-015 | FTP and FTPS adapters | Biztonságos fájlátviteli adapter |
| STD-016 | Document generation and template adapters | Dokumentumgenerálás, sablonkitöltés, mellékletek |
| STD-017 | Import: mapping, preview and validation | Import, mezőleképezés, előnézet, ütközéskezelés |
| STD-018 | Export: format and field selection | Export, formátum és oszlopkiválasztás |
| STD-019 | Declarative master-data CRUD | Deklaratív törzsadatkezelés és kapcsolatok |
| STD-020 | Bulk operations and transactional boundaries | Tömeges műveletek, előnézet és tranzakció |
| STD-021 | Backup and restore: consistent user-data snapshots | Adatmentés, integritás, retenció, visszaállítás |
| STD-022 | Theme and accessible design tokens | Light/dark téma, közös stílusváltozók |
| STD-023 | Reusable accessible UI components | Gombok, modálok, űrlapok, navigáció |
| STD-024 | Lists, search, filters and pagination | Listázás, keresés, szűrés, rendezés, lapozás |
| STD-025 | Scoped user preferences | Felhasználói beállítások, alapértékek, hatókör |
| STD-026 | Localization and formatting | Fordítás, nyelv, dátum- és számformátum |
| STD-027 | Privacy-conscious error reporting | Strukturált hibajelentés, érzékeny adatok kiszűrése |
| STD-028 | Workspace lifecycle and data-source selection | Munkaterület és adatforrás kiválasztása, váltása |
| STD-029 | Schema and dialect compatibility | Sémaverzió, dialektus és képességkompatibilitás |
| STD-030 | Declarative data-quality evaluation | Adatminőség, teljesség, konzisztencia |
| STD-031 | PWA and offline capabilities | PWA, app shell, gyorsítótár, offline működés |
| STD-032 | Chart and diagram engine: statistical and technical visualization | Statisztikai és műszaki diagramok megjelenítése, interakció és exportadapterek |

P1: STD-001–012; P2: STD-013–029, STD-032; P3: STD-030–031. The lifecycle follows candidate, experimental, stable, deprecated and retired; promotion requires registry and test evidence. Full bilingual per-standard specifications are developed with actual implementations, not empty placeholders. No domain schema or application-specific service belongs in these standards.
