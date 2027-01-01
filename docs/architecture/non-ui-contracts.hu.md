# Háttérstandardok: közös szerződések és alkalmazáshatárok

Állapot: 2026-12-04-i forrásauditból származó tervezési mátrix. A standardok
életciklusa `candidate`; a meglévő könyvtár önmagában nem működő csomag. A
privát fogyasztói fájlok tételes leltára a privát koordinációban marad. Itt
csak publikálható, alkalmazásfüggetlen működési követelmények szerepelnek.

## Egységes műveleti szerződések

| STD | Közös művelet és bemenet/kimenet | Alkalmazásnál marad |
|---|---|---|
| 001 | Indítás: deklarált modulok és környezeti képességek ellenőrzése; hiány esetén hibakód. | Belépők, modulválasztás, útvonalak, sorrend. |
| 002 | MySQL PDO-cél ellenőrzése, kötött lekérdezés és tranzakció. Első PHP-implementáció a `packages/database` alatt. | Felhasználó, titok, SQL, adatbázis és séma; a helyi SQLite az STD-010-é. |
| 003 | Típusos, sémával ellenőrzött beállítások; a titkokhoz külön, injektált forrás. | Konkrét kulcsok, privát tároló, felülírási szabály és jogosultság. |
| 004 | Hitelesítési szolgáltató adapter: identitás, érvényesség, visszavonás. | Jelszós/DB/SSO szolgáltató, központi fiók és termékregisztráció. |
| 005 | Session indítási/megújítási/kijelentkezési szerződés, cookie-policy. | Élettartam, név, tároló, HTTPS proxy bizalmi határa; titok nem kerül cookie-ba. |
| 006 | A [PermissionGate](../standards/STD-006/README.md) a `can(subject, action, resource, context)` döntéshez az alany szerepkörét és az adott hatókör szabálytábláját kapja. Alapértelmezésben tilt. | Szerepkör feloldása, hatókör, licenccsomagok, könyvtárak, eszközök és tulajdonos. |
| 007 | CSRF és kontextusfüggő HTML-escape; első PHP-implementáció a `packages/security` alatt. | HTTP-mezők, hibaválasz, megjelenítés és URL/JS/CSS szabály. |
| 008 | Jogosultság/entitlement ellenőrző interfész időponttal és képességgel. | Licenckulcs, értékesítési csomag, központi CLT és offline döntések. |
| 009 | Gépi hibakód, biztonságos publikus üzenet, belső ok és korreláció különválasztva. | Fordítás, HTTP/MCP státusz és megjelenítés. |
| 010 | Nyilvános ZIP/SQLite csomagformátum és böngészős helyi motor, külön verziózott API-val. | A `.zkny` profil, üzleti adapter, SQLite séma, fiók és fájlválasztó. |
| 011 | Mutációs azonosító + payload-lenyomat + eredmény ugyanabban a tranzakcióban; visszajátszás. Első PHP-nyugtakomponens a `packages/audit` alatt. | Tábla, naplófejléc, sorváltozás, jóváhagyási szabály. |
| 012 | MCP-eszköz/scope/hiba/adatátvitel adapterek és OAuth szolgáltatóhatár. | Konkrét eszközök, adatforrás és telepítési útvonal. |
| 013 | Demo adatok izolálása és reset-képesség, csak szintetikus minta. | Demo séma, időzítés, éles adatokhoz való hozzáférés tilalma. |
| 014 | Karbantartási állapot lekérdezése és ellenőrzött kivétel. | Üzemeltetési állapotforrás, feliratok és kivételjog. |
| 015 | FTPS/FTP adapter: cél, átvitel, relatív út, hiba; fájlméret és integritás. | Hitelesítő, alapkönyvtár, engedélyezett fájlok; hálózat nélküli működés nem elvárás. |
| 016 | Dokumentumépítés: adatszerkezet, sablonadapter, kimeneti ellenőrzés. | XLSX/PDF sablon, üzleti mezők és márkázás. |
| 017 | Import: parse → mezőtérkép → validáció → előnézet → alkalmazás. | CSV/XLSX oszlopok, duplikáció és üzleti cél. |
| 018 | Export: forrás sorok, megengedett mezők, kódolás, célformátum. | Adatvédelem, üzleti mezők, fájlnév, letöltési felület. |
| 019 | Deklaratív törzsadat-művelet erőforrás és kapcsolat szerződéssel. | Táblák, FK, mezők, szótárak, sémamigráció. |
| 020 | Tömeges előnézet és végrehajtás azonos normalizált szűrőlenyomattal. | Módosítható mezők, rekordhatár és jóváhagyás. |
| 021 | Mentés/restore: konzisztens pillanatkép, hash és visszaállítási próba. | Retenció, tároló, adatkezelési szabály; helyi csomagéletciklus az STD-010-ben. |
| 024 | Szerveroldali kereső/szűrő/lapozó normalizált feltételekkel. | Mezőallowlist, rendezés, üzleti lekérdezés és UI. |
| 025 | Kulcs/érték beállítások fiók- és eszközhatókörrel, ütközéskezeléssel. | Engedélyezett kulcsok, mentési hely, személyes adatok. |
| 027 | Hibajelentés titokszűréssel és korrelációs azonosítóval. | Naplózási cél, megőrzés, hozzáférés, értesítés. |
| 028 | Munkaterület-azonosító, forrásváltás és nyitott állapot; háttéréletciklus. | Fiókhoz kötés, lista, fájlválasztás és felület. |
| 029 | Sémaverzió és SQL-dialektus képességtérképe; explicit elutasítás. | MySQL és SQLite üzleti séma/migráció, adatbázisteszt. |
| 030 | Deklaratív teljesség- és konzisztenciaszabályok eredményobjektummal. | Minőségi mezők, súlyok, javítás és üzleti fogalmak. |

Az STD-026 fordítás és formázás a felület szövegeit érinti, az STD-022/023/031/032
megjelenítést vagy alkalmazáshéjat érint; ezekhez itt nem vezetünk be
felületet módosító kódot. A 024/025/028 csak a háttérszerződés erejéig
tartozik ide. Az STD-010 meglévő fejlesztése a saját #2 végrehajtási issue-ján
és #11 PR-jén fut; az itt tervezett PHP PDO-kód nem válik SQLite-motorrá.

## Kapcsolódó szerződések és kiadási sorrend

Az alkalmazásadapter a szabványtól elkülönítve választ hitelesítést,
adatforrást és jogosultságot. A mutáció útja: `004/005 → 006/008 → 007 →
002 vagy 010 → 011 → 009/027`. Az STD-011 nyugta és az üzleti változás egy
tranzakcióban legyen; a preview és az éles végrehajtás ugyanazt a bemeneti
lenyomatot használja. Az STD-010 helyi ZIP írása a saját ellenőrzött
revízióval és céladapterrel történik, nem szerveroldali PDO-tranzakcióval.

Jelölt kód vagy leírás csak akkor válhat kiadássá, ha önálló telepítés, két
szintetikus fogyasztó, negatív biztonsági próbák, kompatibilitás,
licenc/SBOM, SHA-256 manifest és fogyasztói regresszió rendelkezésre áll.
Éles adatbázis-migráció és alkalmazásbevezetés külön feladat.
