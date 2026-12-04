# STD-010 böngészős motor: következő közös szerződés

Állapot: candidate tervezési kiegészítés a [ZPF formátumhoz](package-format.hu.md)
és a [motor API-hoz](engine-api.md). A folyamatban lévő #11 PR a generikus
ZIP adaptert, a memóriabeli SQLite WASM adaptert és az OPFS céladaptert
fejleszti. A következő kapu a valós böngészős worker és az alkalmazásonkénti
integráció bizonyítása. Ez a dokumentum nem jelöl kész, kiadott böngészős motort.

## Feladatmegosztás

| Réteg | Bemenet és felelősség | Nem tartozik bele |
|---|---|---|
| ZPF ZIP/formátum | Megbízható alkalmazásdefiníció, manifest, fájlintegritás, formátumazonosító, külön `formatVersion`. | Kiterjesztés alapján történő bizalom, könyvüzleti séma. |
| Motor | `create/open/validate/save/saveAs/backup/restore/close`, revízió, ütközés, állapothibák és megszakítás. | Felhasználói fiók, könyvtárlista, engedélyezett könyvművelet. |
| SQLite worker | A host által rögzített verziójú WASM és megbízható séma-regiszter; tranzakciók, FK, integritás, korlátos SQL-hívások. | Importált csomagból futtatott DDL, távoli adatbázis, PDO. |
| Helyi céladapter | OPFS revízióhoz kötött csere és visszaellenőrzés, saját originen; explicit fájlletöltési/fájlválasztási adapter. | Automatikus szerverfeltöltés vagy több origin közötti szinkron. |
| Fogyasztó | `.zkny` profil, aktuális séma, üzleti adapter, azonosítás után fájlválasztás. | Külön ZIP-/SQLite-motor. |

## Worker üzenetszerződés javaslat

Minden kérés: `{ requestId, operation, workspaceId, payload, expectedRevision? }`.
Minden válasz: `{ requestId, ok, result? , error?: {code, retryable} }`.
A `workspaceId` csak a motor futásidejű, nem importált azonosítója. A főszál
csak másolható adatokat küld; adatbázis-handle, jelszó és SQL-szöveg nem
kerül vissza. A worker `open` előtt a megbízható, host által adott
`schemaId@schemaVersion` regisztert kapja; az importált manifest csak
azonosítható és ellenőrizhető, végrehajtandó SQL-t nem adhat. `edit` művelet
alkalmazás által engedélyezett, paraméterezett műveletet kap, explicit
tranzakcióval és méret-/időkorláttal. A `cancel` a még nem véglegesített
futást megszakítja; a már elküldött mentés bizonytalan visszaigazolását a
motor revízió-visszaolvasással oldja fel, új mutációval nem találgat.

A workerhibák legalább: `UNSUPPORTED_CAPABILITY`, `INVALID_PACKAGE`,
`UNSUPPORTED_VERSION`, `UNTRUSTED_SCHEMA`, `INTEGRITY_FAILED`,
`REVISION_CONFLICT`, `QUOTA_EXCEEDED`, `CANCELLED`, `UNCERTAIN_COMMIT`.
Az üzenetekben nincs személyes adatot tartalmazó napló; a fogyasztó külön
dönt a megjelenítésről. A format/profile/schema/engine kiadási identitás
külön mező, az egyik változása nem lépteti automatikusan a többit.

## Elfogadási próbák

1. Két eltérő, semleges szintetikus profil ugyanazt a motort és workert
   használja; külön adatbázissémával, mellékletfával és kiterjesztéssel.
2. Tényleges böngészőben: létrehozás → tranzakció → ZIP-mentés → lapbezárás
   → újranyitás → állomány- és adatbázis-visszaolvasás, hálózat nélküli
   helyi műveletekkel. A `File System Access` hiányzó képessége külön,
   letöltési mentési célra vált; ezt a felület jelzi, nem a formátum.
3. Két lap egyszerre szerkeszt; a második mentés revízióütközésre fut és
   megőrzi az első érvényes csomagot. Vizsgálandó a Web Locks és OPFS
   képességhiány, a kvóta, a permission elvesztése, a köztes böngészőleállás
   és a mentés utáni elveszett visszaigazolás.
4. Ismeretlen sémaverzió, idegen profil, hibás integritás, túl nagy ZIP,
   duplikált út, ZIP slip, importált trigger/DDL és hibás SQLite-snapshot
   elutasítása, az eredeti példány megtartásával.
5. A `.zkny` fogyasztói integrációban az alkalmazás profilja és üzleti
   adaptere külön van; a SQLite séma kiadása a séma tulajdonosától érkezik.
   A helyi identitás és a „Saját könyvtárak” felület nem kerül a motorba.

Ez a szerződés az STD-002 szerveroldali MySQL PDO útjától elkülönül. Az
STD-011 naplózási/nyugta-szerződés helyi adaptációja a fogyasztó SQLite
tranzakcióján belül történhet, míg a ZIP commit az STD-010 revízió-protokollja.
Sem az STD-011, sem az STD-021 nem írhatja felül a csomag korábbi bizonyított
mentését egy bizonytalan állapotú fájllal.
