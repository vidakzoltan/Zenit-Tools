# Zenit Package Format (ZPF) v1

Felülvizsgálatra javasolt tervezet. [English version](package-format.md).

A „kötelező” és a „tilos” a v1 megfelelési feltételeit jelöli. A leírás a hordozható konténerre és a kompatibilitás megállapításához szükséges alkalmazásdefinícióra vonatkozik.

## ZIP-konténer

A csomag egyetlen klasszikus ZIP-archívum, az első helyi fájlfejléctől a központi könyvtár lezáró rekordjáig. Az olvasónak támogatnia kell a 0 (Stored) és 8 (Deflate) módszert. A ZIP64, a többkötetes archívum, a titkosítás, az adatleíró rekord, a központi könyvtár titkosítása, az extra mezők, a megjegyzések, a külön könyvtárbejegyzések, valamint a szimbolikus linkként vagy speciális fájlként jelölt bejegyzések elutasítandók. A csomagútvonal mindkét fejlécben közvetlenül ASCII bájtokból áll. A ZIP UTF-8 jelzőbitje be- vagy kikapcsolt lehet. A fejlécbeli névnek, jelzőbiteknek, tömörítési módnak, CRC-nek és méreteknek egyezniük kell a helyi és a központi rekordban. Minden központi bejegyzéshez külön helyi rekord tartozik. A hiányzó, hivatkozás nélküli és átfedő bejegyzéseket, valamint a ZIP-rekordsoron kívüli adatot el kell utasítani.

Az általános célú jelzőbitek közül a 11. (UTF-8), illetve Deflate esetén az 1. és a 2. (tömörítési beállítások) engedélyezett.

A gyökérben kötelező a `manifest.json` és az `integrity.sha256`. Minden más bejegyzés szabályos adatfájl. A könyvtárakat a fájlok útvonalai adják meg. A bejegyzések sorrendje és időbélyege szabadon választható.

| Korlát | Megengedett felső határ |
|---|---:|
| Archívum a ZIP-metaadatokkal együtt | 512 MiB |
| Bejegyzések a két vezérlőfájllal együtt | 4096 |
| Összes tömörítetlen méret | 1 GiB |
| Egy tömörítetlen adatfájl | 256 MiB |
| Tömörítetlen `manifest.json` | 64 KiB |
| Tömörítetlen `integrity.sha256` | 2 MiB |

A KiB, MiB és GiB 1024 hatványai. A megadott és a tényleges méreteket is ellenőrizni kell. Az olvasó korlátozza a kitömörítést a kimenet lefoglalása vagy kiírása előtt, és megszakítja a feldolgozást, ha a kimenet mérete eltér a megadott értéktől. A ZIP CRC-32-nek és a csomagbeli SHA-256 lenyomatoknak egyaránt egyezniük kell.

## Hordozható útvonalak

Az útvonal relatív, legfeljebb 240 bájt. A `/` jellel elválasztott szegmensek 1–64 karakteresek. Kisbetűs ASCII betűvel vagy számmal kezdődnek, és ezeken kívül csak pontot, aláhúzást és kötőjelet tartalmazhatnak. Ponttal végződniük tilos. A szegmens első pont előtti része nem lehet `con`, `prn`, `aux`, `nul`, `com1`–`com9` vagy `lpt1`–`lpt9`. Kezdő és záró perjel, üres szegmens, fordított perjel, abszolút út és pontszegmens érvénytelen. A duplikált utat és az azonos néven szereplő fájl és szülőkönyvtár ütközését a vezérlőfájloknál is el kell utasítani. Az összehasonlítás bájtonként történik URL-dekódolás, kis- és nagybetűk átalakítása vagy automatikus átnevezés nélkül.

## Manifest és integritás

A `manifest.json` BOM és ismétlődő objektumkulcs nélküli UTF-8 JSON, és kötelező megfelelnie a [v1 manifest sémának](../../../json/schemas/package-format-v1-manifest.schema.json). A formátumazonosító `zenit-package-format`, a formátumverzió `1`. A formátumot az archívum és a manifest alapján kell megállapítani. A fájlkiterjesztés, a MIME-típus és a ZIP-azonosító önmagában kevés a kompatibilitás megállapításához.

A manifest és a definíció minden számmezője pozitív tízes számrendszerbeli egész szám. A JSON-beli érték 1–9 számjeggyel kezdődik, ezt tetszőleges számú 0–9 számjegy követheti. A törtet és a kitevős alakot akkor is el kell utasítani, ha a JSON-olvasó támogatott egész számra kerekítené. Az eredeti számalakot és az értékhatárokat a futtatókörnyezet számtípusára alakítás előtt kell ellenőrizni.

A manifest rögzíti az alkalmazásazonosítót, a profil azonosítóját és verzióját, a séma azonosítóját és verzióját, az adatbázis útvonalát, az elvárt képességeket, a csomag UUID-jét és revízióját. Az azonosítók kisbetűs, pontokkal tagolt nevek, hálózati hivatkozás nélkül. A formátumverzió a konténert, a profil- és sémaverzió külön fogyasztói szerződéseket azonosít. Az UUID kisbetűs, RFC 9562 szerinti UUIDv4. Új önálló csomag új UUID-t és 1-es revíziót kap. Az azonos csomag sikeres felülírásakor a revízió eggyel nő. A revízió pozitív, pontosan ábrázolható egész szám a séma felső határán belül. Elavult írási alap vagy kimerült revíziószámláló esetén a mentés előtt külön helyreállítási döntés szükséges.

Az `integrity.sha256` pontosan egyszer tartalmazza a `manifest.json`-t és az összes adatfájlt. Saját magát nem tartalmazhatja. Minden sor 64 kisbetűs hexadecimális SHA-256 karakterből, két ASCII szóközből, a pontos ZIP-útvonalból és egy LF sorvégejelből áll. Az útvonalak ASCII szerint növekvő sorrendben szerepelnek. BOM, CR, üres sor, escape-szekvencia, ismétlődő útvonal vagy további adat érvénytelen. A lenyomat alapja a bejegyzés pontos tömörítetlen bájtsorozata. Az olvasó az integritáslistát az archívum teljes fájllistájához hasonlítja, és a hiányzó, többlet- vagy eltérő lenyomatú tételeket elutasítja. A lenyomatok a belső konzisztenciát igazolják. Az eredet hitelesítését és a titkosítást külön mechanizmus biztosíthatja.

## Alkalmazásdefiníció és SQLite-pillanatkép

Az alkalmazás az archívumon kívülről adja a megbízható [v1 definíciót](../../../json/schemas/package-format-v1-definition.schema.json), BOM és ismétlődő objektumkulcs nélküli UTF-8 JSON-ként. Munkaterület megnyitásához a manifest formátumverziójának, alkalmazásazonosítójának, profilobjektumának, sémaobjektumának, adatbázisútvonalának és elvárt képességeinek pontosan meg kell egyezniük egy támogatott definícióval. A `definitionVersion` külön a definíciós fájl verziója. A kimeneti fájl javasolt kiterjesztését a definíció `fileExtension` mezője adja meg. Importált csomag nem választhat futtatandó kódot, nem tölthet le sémát és nem adhat saját megbízható definíciót. Az ismeretlen verziót vagy képességet a meglévő munkaterület módosítása nélkül kell elutasítani.

Az adatbázis útvonalának alkalmazásdefiníció nélküli ellenőrzéskor is egy adatfájlra kell mutatnia. Első szegmense nem lehet vezérlőfájlnév, és nem szerepelhet a definíció `attachmentRoots` listájában. Minden mellékletgyökér külön, egyetlen érvényes szegmensből álló felső szintű könyvtárnév, a két vezérlőfájl neve kivételével. A `requiredFiles` útvonalai kanonikusak, és valamelyik mellékletgyökér alatt helyezkednek el. Kötelező fájl útvonala nem lehet másik kötelező fájl szülőútvonala. Minden megadott kötelező fájlnak léteznie kell. Az összes többi adatfájlnak szintén valamelyik megadott mellékletgyökér alatt kell lennie. Az üres mellékletkönyvtárakhoz nem kell ZIP-bejegyzés.

A v1 az `sqlite3` képességet követeli meg. Az adatbázis önálló SQLite 3 pillanatkép, a fájlfejléc olvasási és írási verziója 1 (rollback-kompatibilis formátum). Az adatbázis mellé tilos WAL-, SHM- vagy naplófájlt csomagolni. Az írónak azonos logikai revízióban kell rögzítenie a véglegesített adatbázist és a mellékleteket. Konzisztens pillanatképkészítési művelettel biztosítsa, hogy a kiadott adatbázis kísérőfájlok nélkül megnyitható legyen. Az adatbázisfejléc `application_id` mezőjének egyeznie kell a definíció `sqliteApplicationId` értékével, a `user_version` mezőnek a `schema.version` értékével. Mindkét érték pozitív, előjeles 32 bites egész szám.

A munkaterület aktiválása előtt a fogyasztó elkülönített munkaterületen, saját megbízható alkalmazásszabályaival ellenőrzi a támogatott sémát. Kötelező az SQLite integritási és idegenkulcs-ellenőrzése, az elérhető SQLite-funkciók korlátozása és a nem támogatott sémaobjektumok elutasítása. Az archívum és az adatbázis bemenete bizalmatlan. Csak sikeres szerkezeti, tartalmi, integritási és alkalmazásoldali ellenőrzés után szabad elfogadni. Az aktív munkaterület részleges felülírása tilos. A konténer ellenőrző eszközének ellenőriznie kell a manifestben megadott adatbázis SQLite-fájlszignatúráját, valamint az olvasási és írási fejlécverziót. Ezután az SQL-kód futtatása nélkül kilistázhatja az ellenőrzött bejegyzéseket. A munkaterület megnyitásához az alkalmazáskompatibilitás és a teljes adatbázis-ellenőrzés is szükséges.

## Együttműködés más eszközökkel

A [szintetikus példák](../../../packages/package-format/examples/README.md) eltérő definíciókat használnak. Elutasítási példa a hiányzó, felesleges vagy eltérő lenyomat, az ismétlődő manifestkulcs, a nem támogatott verzió vagy képesség, az összeférhetetlen SQLite-azonosító vagy sémaverzió, illetve a hiányzó kötelező fájl. A JSON Schema dokumentumonként ellenőrzi a szerkezetet. Az archívumkorlátok, a teljes útvonalszabály, a pontos definícióegyezés, az integritáslista lefedettsége és az adatbázis állapota külön ellenőrzést igényel.

Hivatkozások: [ZIP APPNOTE](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT), [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), [RFC 9562](https://www.rfc-editor.org/rfc/rfc9562), [JSON Schema 2020-12](https://json-schema.org/draft/2020-12), [SQLite File Format](https://www.sqlite.org/fileformat.html), [SQLite Backup API](https://www.sqlite.org/backup.html).
