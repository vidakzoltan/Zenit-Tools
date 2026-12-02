import assert from "node:assert/strict";
import test from "node:test";
import { mountChart, normalizeChart, svgRenderer } from "../src/index.js";

class FixtureElement {
    children = [];
    attributes = {};
    style = {};
    textContent = "";

    constructor(name, ownerDocument) {
        this.name = name;
        this.ownerDocument = ownerDocument;
    }

    setAttribute(name, value) {
        this.attributes[name] = value;
    }

    append(...children) {
        for (const child of children) {
            child.parent = this;
            this.children.push(child);
        }
    }

    replaceWith(next) {
        const index = this.parent.children.indexOf(this);
        this.parent.children[index] = next;
        next.parent = this.parent;
        this.parent = null;
    }

    remove() {
        this.parent.children.splice(this.parent.children.indexOf(this), 1);
        this.parent = null;
    }
}

function container() {
    const document = {
        createElement(name) {
            return new FixtureElement(name, this);
        },
        createElementNS(namespace, name) {
            const node = this.createElement(name);
            node.namespace = namespace;
            return node;
        },
        defaultView: {
            XMLSerializer: class {
                serializeToString(node) {
                    return `<${node.name} xmlns="${node.namespace}" />`;
                }
            },
        },
    };
    return document.createElement("section");
}

function all(node, name) {
    return [node, ...node.children.flatMap(child => all(child, name))].filter(child => child.name === name);
}

function balances() {
    return {
        version: 1, title: "Illustrative balances",
        xAxis: { kind: "category", label: "Period", categories: ["Jan", "Feb", "Mar"] },
        yAxes: [
            { id: "amount", label: "Balance", unit: "EUR" },
            { id: "ratio", label: "Ratio", unit: "%" },
        ],
        series: [
            { id: "net", label: "Net", type: "bar", yAxis: "amount",
                points: [{ x: "Jan", y: -12.75 }, { x: "Feb", y: null }, { x: "Mar", y: 8 }] },
            { id: "target", label: "Target", type: "bar", yAxis: "amount",
                points: [{ x: "Jan", y: 5 }] },
            { id: "ratio", label: "Ratio", type: "line", yAxis: "ratio",
                points: [{ x: "Jan", y: 25 }, { x: "Feb", y: null }, { x: "Mar", y: 18 }] },
        ],
    };
}

function technical() {
    return {
        version: 1, title: "Sensor response",
        xAxis: { kind: "number", label: "Displacement", unit: "mm" },
        yAxes: [{ id: "response", label: "Response", unit: "mV" }],
        series: [{ id: "sensor", label: "Sample A", type: "scatter", yAxis: "response",
            points: [{ x: -2, y: 2.45 }, { x: 0, y: 0 }, { x: 4, y: 9.125 }] }],
    };
}

test("the model preserves units, negative values, zero and missing values", () => {
    const input = balances();
    const chart = normalizeChart(input);
    input.series[0].points[0].y = 100;
    assert.deepEqual(chart.series[0].points.map(point => point.y), [-12.75, null, 8]);
    assert.equal(chart.yAxes[1].unit, "%");
    assert.equal(normalizeChart(technical()).series[0].points[1].y, 0);
    assert(Object.isFrozen(chart.series[0].points[0]));
});

test("the model rejects invalid axes, duplicate bars and type coercion", () => {
    const invalid = technical();
    delete invalid.xAxis.unit;
    assert.throws(() => normalizeChart(invalid), /declare its unit/);
    invalid.xAxis.unit = "mm";
    invalid.series[0].yAxis = "missing";
    assert.throws(() => normalizeChart(invalid), /unknown Y axis/);
    invalid.series[0].yAxis = "response";
    invalid.series[0].points[0].y = "2.45";
    assert.throws(() => normalizeChart(invalid), /finite number or null/);
    const duplicate = balances();
    duplicate.series[0].points.push({ x: "Jan", y: 4 });
    assert.throws(() => normalizeChart(duplicate), /must be unique/);
});

test("the SVG draws grouped bars and omits the line segment across a gap", () => {
    const root = container();
    const chart = mountChart(root, balances());
    const svg = all(root, "svg")[0];
    assert.equal(svg.attributes["aria-label"], "Illustrative balances");
    const bars = all(svg, "rect").slice(1);
    assert.equal(bars.length, 3);
    assert.notEqual(bars[0].attributes.x, bars[2].attributes.x);
    assert(Number(bars[0].attributes.height) > 0);
    assert.equal(all(svg, "circle").length, 2);
    assert.equal(all(svg, "line").filter(line => line.attributes["stroke-width"] === "2").length, 0);
    assert(all(svg, "text").some(label => label.textContent === "Target"));
    assert(all(root, "td").some(cell => cell.textContent === "-12.75 (EUR)"));
    assert(all(root, "td").some(cell => cell.textContent === "—"));
    assert.match(chart.export("svg"), /^<svg /);
    assert.throws(() => chart.export("png"), /does not support/);
});

test("the renderer maps XY values, supports light/dark updates and leaves siblings in place", () => {
    const root = container();
    const sibling = root.ownerDocument.createElement("p");
    root.append(sibling);
    const chart = mountChart(root, technical());
    const previous = root.children[1];
    const dots = all(root, "circle");
    assert.equal(dots.length, 3);
    assert(Number(dots[0].attributes.cx) < Number(dots[2].attributes.cx));
    assert(Number(dots[0].attributes.cy) > Number(dots[2].attributes.cy));
    assert(all(root, "td").some(cell => cell.textContent === "9.125 (mV)"));
    assert.throws(() => chart.update({ version: 0 }), /Unsupported/);
    assert.equal(root.children[1], previous);
    chart.update(technical(), { theme: "dark" });
    assert.notEqual(root.children[1], previous);
    assert.equal(all(root, "rect")[0].attributes.fill, "#1b2028");
    chart.destroy();
    chart.destroy();
    assert.deepEqual(root.children, [sibling]);
});

test("time positions use UTC epoch milliseconds and chart labels are text", () => {
    const root = container();
    const input = technical();
    input.title = "Signal <A> & <B>";
    input.xAxis = { kind: "time", label: "Time" };
    input.series[0].points = [
        { x: Date.UTC(2026, 11, 2, 8), y: 3 },
        { x: Date.UTC(2026, 11, 2, 9), y: 4 },
    ];
    mountChart(root, input);
    assert.equal(all(root, "title")[0].textContent, "Signal <A> & <B>");
    assert(all(root, "td").some(cell => cell.textContent === "2026-12-02T09:00:00.000Z"));
    assert(all(root, "text").some(label => label.textContent === "09:00:00.000Z"));
    input.series[0].points[0].x += 0.5;
    assert.throws(() => normalizeChart(input), /UTC epoch millisecond/);
});

test("alternatives remain available when a series is empty", () => {
    const root = container();
    const input = technical();
    input.series[0].points = [{ x: 1, y: null }];
    mountChart(root, input, { emptyLabel: "Nincs adat", tableLabel: "Adattábla" });
    assert.equal(all(root, "circle").length, 0);
    assert(all(root, "text").some(label => label.textContent === "Nincs adat"));
    assert.equal(all(root, "summary")[0].textContent, "Adattábla");
    assert.equal(all(root, "td").at(-1).textContent, "—");
});

test("the lifecycle honors an adapter's declared export and cleanup", () => {
    const root = container();
    let disposed = 0;
    const renderer = {
        capabilities: { exportFormats: ["pdf"] },
        render(document, definition, options) {
            const view = svgRenderer.render(document, definition, options);
            return { element: view.element, export: format => format, dispose: () => { disposed += 1; } };
        },
    };
    const mounted = mountChart(root, technical(), { renderer });
    assert.equal(mounted.export("pdf"), "pdf");
    mounted.update(technical());
    mounted.destroy();
    assert.equal(disposed, 2);
});

test("large finite data ranges still produce finite SVG positions", () => {
    const root = container();
    const input = technical();
    input.series[0].points = [
        { x: -Number.MAX_VALUE, y: Number.MAX_VALUE },
        { x: Number.MAX_VALUE, y: -Number.MAX_VALUE },
    ];
    mountChart(root, input);
    for (const point of all(root, "circle")) {
        assert(Number.isFinite(Number(point.attributes.cx)));
        assert(Number.isFinite(Number(point.attributes.cy)));
    }
});
