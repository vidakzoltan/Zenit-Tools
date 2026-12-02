# Chart and diagram engine / Diagrammegjelenítő motor

**Status: candidate. Initial browser implementation for review.**

Standard reference: STD-032. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md) and [development issue #6](https://github.com/vidakzoltan/Zenit-Tools/issues/6).

Use the native ESM [entrypoint](src/index.js) in a browser. The built-in SVG renderer has no external runtime dependencies. See the [standard and architecture decision](../../docs/standards/STD-032/README.md).

```js
import { mountChart } from "./src/index.js";

const definition = {
    version: 1,
    title: "Illustrative measurements",
    xAxis: { kind: "number", label: "Displacement", unit: "mm" },
    yAxes: [{ id: "output", label: "Output", unit: "mV" }],
    series: [{
        id: "sample", label: "Sample A", type: "scatter", yAxis: "output",
        points: [{ x: 0, y: 0 }, { x: 1.5, y: 4.25 }, { x: 3, y: null }],
    }],
};

const chart = mountChart(document.querySelector("#chart"), definition, { locale: "en" });
chart.update(definition, { theme: "dark" });
const svg = chart.export("svg");
// Call chart.destroy() when the host removes the view.
```

### Input and lifecycle / Bemenet és életciklus

- An X axis is numeric, categorical or time-based. Category labels are unique and set the display order. Time values are UTC epoch milliseconds. Numeric axes require a unit string. Use `""` for dimensionless values. / Az X tengely numerikus, kategóriás vagy időbeli. A kategóriacímkék egyediek és megadják a sorrendet. Az időérték UTC epoch ezredmásodperc. Minden numerikus tengely megkapja az egységét. Egység nélküli értékhez használj üres sztringet.
- Each series references one Y axis. Bars require a category axis and one point per category per series. XY scatter accepts numeric and time axes. Line segments follow the given point order and break at `null`. / Minden adatsor egy Y tengelyre hivatkozik. Oszlopdiagramhoz kategóriatengely kell, adatsoronként és kategóriánként egy ponttal. Az XY-diagram numerikus és időtengelyen használható. A vonal a megadott pontsorrendet követi, `null` esetén megszakad.
- The default table preserves the original Y numbers. Optional axis label functions take `(value, axis)`. Localized text options include `tableLabel`, `seriesLabel`, `valueLabel`, `emptyLabel` and `missingLabel`. / A táblázat megőrzi az eredeti Y értékeket. Az opcionális `formatX` és `formatY` függvény `(value, axis)` alakú. A táblacím, fejléc és az üres vagy hiányzó adatok felirata lokalizálható.
- An update validates and renders a replacement before detaching the previous view. `destroy()` detaches the chart and calls the renderer's optional cleanup. The renderer exposes `capabilities.exportFormats` so the host can offer supported exports. / A frissítés az előző nézet eltávolítása előtt validálja és elkészíti az új nézetet. A `destroy()` eltávolítja a diagramot és meghívja az adapter opcionális takarítását. Az alkalmazás a `capabilities.exportFormats` alapján ajánlhat exportálási lehetőséget.

A custom renderer implements `render(document, model, options)` and returns an `element`, an optional `export(format)` for advertised formats and an optional `dispose()`. The model is immutable. The SVG renderer declares its capabilities through `svgRenderer.capabilities`. / A külső adapter `render(document, model, options)` metódust ad, amely az `element` elemet, a jelzett exportokhoz az opcionális `export(format)`, a takarításhoz az opcionális `dispose()` metódust adja vissza. A modell módosíthatatlan.

Run `node --test packages/chart-diagram-engine/tests/*.test.js` from the repository root with Node.js 24. Tests exercise grouped/mixed categorical and numeric/time XY inputs with a test document. / A teszt Node.js 24 alatt fut a repó gyökeréből. Szintetikus kategóriás, numerikus és idősoros adatokat, valamint a renderelő DOM-műveleteit ellenőrzi tesztdokumentummal.
