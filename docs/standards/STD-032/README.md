# STD-032 — Chart and diagram engine / Diagrammegjelenítő motor

Status / Állapot · candidate. See [development issue #6](https://github.com/vidakzoltan/Zenit-Tools/issues/6).

## Architecture decision / Tervezési döntés

Consumer assessments identified three recurring needs in published requirements: categorical statistical charts, mixed reports with distinct measures, and technical XY displays. The common API accepts prepared series and explicit axis definitions. An application supplies labels, reports, calculations, data access and filtering. A renderer translates the same validated model into geometry and declares its export capabilities.

A felmérések alapján közös igény a kategóriás statisztikai ábra, az eltérő mértékegységű adatsorok vegyes megjelenítése és a műszaki XY-diagram. Közös a kész adatsorok és a tengelyek deklaratív szerződése. Az alkalmazás adja a címkéket, riportokat, számításokat, adatforrást és szűrést. A renderelő ugyanebből az ellenőrzött modellből rajzol, és megadja, milyen formátumba tud exportálni.

| Boundary / Határ | Decision / Döntés |
|---|---|
| Rendering / Megjelenítés | A native SVG renderer provides a first implementation of the browser lifecycle and vector export with zero runtime dependencies. Canvas and third-party adapters can use the same contract after capability and dependency review. / A natív SVG-renderelő a böngészős életciklus és a vektorexport első implementációja, futásidejű függőség nélkül. Canvas és külső adapter ugyanazt a szerződést használhatja képesség- és függőségi vizsgálat után. |
| Theme and UI / Téma és felület | STD-022 can supply the theme and STD-023 can host the chart as a normal UI element. The chart accepts light/dark selection and exposes a native data table. / Az STD-022 adhatja a témát, az STD-023 a megjelenítő felületet. A diagram külön kapja a világos vagy sötét beállítást, és natív adattáblát ad. |
| Localization / Lokalizáció | The consuming application can use STD-026 to provide a locale, labels and axis formatters. Values and units are invariant. / Az alkalmazás STD-026 szerint adhat nyelvi beállítást, feliratot és tengelyformázót. Az érték és a mértékegység változatlan. |
| Export and documents / Export és dokumentum | The renderer produces supported chart assets. STD-018 can consume the asset for export and STD-016 for document composition. / A renderelő a támogatott diagramfájlokat állítja elő. Az STD-018 exportáláshoz, az STD-016 dokumentum összeállításához használhatja őket. |

## First implementation / Első implementáció

The [development source and examples](../../../packages/chart-diagram-engine/README.md) support grouped bars on a category axis, lines, XY scatter, mixed series and up to two independently scaled Y axes. A `null` value skips a mark and breaks a line. Zero and negative values keep their meaning. The data table shows the original values and units. The first export capability is SVG.

A [forrás és a példa](../../../packages/chart-diagram-engine/README.md) kategóriás csoportos oszlopot, vonalat, XY-pontdiagramot és vegyes adatsorokat támogat, legfeljebb két külön skálázott Y tengellyel. A `null` helyén a jel kimarad, a vonal megszakad. A nulla és a negatív érték megőrzi a jelentését. Az adattábla az eredeti értékeket és egységeket mutatja. Az első exportformátum SVG.

Stacked and circular charts, technical overlays and annotations, interaction, PNG/PDF export and visual browser verification remain open in #6. Compatibility should be verified before an application replaces an existing chart.

A halmozott és kördiagramok, a műszaki fedőréteg és annotáció, a diagraminterakció, a PNG/PDF export és a vizuális böngészőteszt a #6 nyitott feladatai. Az alkalmazás a meglévő diagram kiváltása előtt ellenőrzi a paritást.
