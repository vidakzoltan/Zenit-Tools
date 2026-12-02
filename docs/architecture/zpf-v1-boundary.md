# STD-010 — ZPF and local storage boundary / A ZPF és a helyi tárolás határa

Status / Állapot: proposed for review, candidate / felülvizsgálatra javasolt tervezet, jelölt. See / Kapcsolódó feladat [Zenit-Tools #2](https://github.com/vidakzoltan/Zenit-Tools/issues/2).

## Context and decision

A consumer needs a portable snapshot containing its database and attachments and a local workspace in which to edit them. A raw SQLite file leaves the attachments outside the snapshot. A ZIP profile gives independent readers standard tooling and allows the database bytes and attachments to be verified together.

| Layer | Responsibility |
|---|---|
| Package format | Versioned ZIP subset, manifest and integrity list, portable paths, size limits and SQLite snapshot envelope. The specification is sufficient for a third-party reader or writer. |
| Trusted application definition | Application/profile identity, file extension, schema version, SQLite application ID, database path and allowed attachment layout. The application supplies this declaratively. Domain schema, migrations and checks remain application-owned. |
| Local storage engine | In a later implementation, enforce the format and the supplied definition, stage and verify imports, coordinate transactions and attachments, and commit a new revision without destroying the last valid snapshot. Browser workspace, database and user-selected file access are engine adapters. |

Use independent format, definition, profile, schema and engine/API versions. Only the format, profile and schema identity are written to the manifest. A consumer pins a compatible engine version through its own package integration. The definition and example data require no Zenit service or existing application. The two examples differ in layout, schema and application identity.

Draft v1 uses a bounded classic ZIP subset, a portable lowercase ASCII path grammar, exact profile/schema matching and one self-contained SQLite 3 snapshot. These are reviewable design choices. ASCII applies to archive paths only. Applications can store Unicode labels and file names in their own data. Exact matching makes future upgrade paths explicit. A format reader may inventory the verified package before it has an application definition, but cannot activate it as an application workspace.

The [engine API draft](../standards/STD-010/engine-api.md) describes staged import, scoped editing and conditional save. The adapter review must demonstrate enforcement of ZIP bounds and header checks, SQLite import isolation, workspace locking, failed-save recovery and the browser capability matrix. Dependency selection, migration, engine release and application integration are later work.

## Háttér és döntés

A fogyasztónak hordozható pillanatkép kell az adatbázissal és a mellékletekkel, valamint helyi munkaterület a szerkesztéshez. A nyers SQLite fájl mellett a mellékletek külön maradnának. A ZIP-szerződés szabványos eszközökkel olvasható, és az adatbázis a mellékletekkel együtt ellenőrizhető.

| Réteg | Felelősség |
|---|---|
| Csomagformátum | Verziózott ZIP-részhalmaz, manifest és integritáslista, hordozható elérési utak, méretkorlátok és önálló SQLite-pillanatkép. A leírásból harmadik fél is készíthet olvasót és írót. |
| Megbízható alkalmazásdefiníció | Alkalmazás- és profilazonosító, kiterjesztés, sémaverzió, SQLite-alkalmazásazonosító, adatbázisútvonal és mellékletstruktúra. Az alkalmazás deklaratívan adja meg. Az üzleti séma, a migrációk és az üzleti ellenőrzések is az alkalmazás felelősségei. |
| Helyi tárolómotor | A későbbi motor ellenőrzi a formátumot és az alkalmazásdefiníciót, elkülönítve dolgozza fel az importot, összehangolja az adatbázis és a mellékletek változásait, és megőrzi az előző érvényes pillanatképet sikertelen mentéskor. A böngészős munkaterület, az adatbázis és a felhasználó által kiválasztott fájl elérése adapterfeladat. |

A formátum, a definíció, a profil, a séma és a motor API-ja külön verziót kap. A manifest a formátum, a profil és a séma azonosságát rögzíti. A fogyasztó a saját integrációjában rögzíti a kompatibilis motorverziót. A két, egymástól eltérő szintetikus példához elegendő a saját séma, elrendezés és alkalmazásazonosító.

A v1 tervezet méretkorlátos klasszikus ZIP-et, kisbetűs ASCII csomagútvonalakat, pontos profil- és sémaverzió-egyezést és önálló SQLite 3 adatbázis-pillanatképet használ. Ezek felülvizsgálható döntések. Az ASCII-korlát a csomagbeli utakra vonatkozik. Az alkalmazás a saját adataiban Unicode feliratokat és fájlneveket tárolhat. A pontos egyezés egyértelművé teszi, mikor kell migráció. Az olvasó alkalmazásdefiníció nélkül is ellenőrizheti és leltározhatja a csomagot, de alkalmazás-munkaterületté csak megbízható definíció alapján nyithatja meg.

A [motor API-tervezete](../standards/STD-010/engine-api.md) leírja az előkészített importot, a tranzakcióra korlátozott szerkesztést és a feltételes mentést. Az adapterek felülvizsgálatakor igazolni kell a ZIP-korlátok és -fejlécek ellenőrzését, az SQLite-import elkülönítését, a munkaterület zárolását és a hibás mentés utáni helyreállítást. A böngészőképességeket külön vizsgálat rögzíti. A függőségválasztás, a migráció, a motorkiadás és az alkalmazásintegráció későbbi feladat.

[English format draft](../standards/STD-010/package-format.md) · [Magyar formátumtervezet](../standards/STD-010/package-format.hu.md)
