const XML_NS = "http://www.w3.org/2000/svg";
const WIDTH = 720;
const TOP = 64;
const BOTTOM = 322;
const THEMES = {
    light: { ink: "#20242b", paper: "#ffffff", grid: "#d8dfe8", colors: ["#145ea8", "#a13a2c", "#257a50", "#7046a5"] },
    dark: { ink: "#f0f3f6", paper: "#1b2028", grid: "#566171", colors: ["#76baff", "#ff947d", "#73d9a5", "#c5a6ff"] },
};

function svgElement(document, type, attributes, content) {
    const node = document.createElementNS(XML_NS, type);
    for (const [name, value] of Object.entries(attributes)) {
        node.setAttribute(name, String(value));
    }
    if (content !== undefined) {
        node.textContent = String(content);
    }
    return node;
}

function htmlElement(document, type, content) {
    const node = document.createElement(type);
    if (content !== undefined) {
        node.textContent = String(content);
    }
    return node;
}

function extent(values) {
    let min = Infinity;
    let max = -Infinity;
    for (const value of values) {
        min = Math.min(min, value);
        max = Math.max(max, value);
    }
    return min === Infinity ? [0, 0] : [min, max];
}

function scale([min, max], start, end) {
    const span = max - min;
    return value => {
        if (span === 0) {
            return (start + end) / 2;
        }
        // A finite domain can still overflow when subtracting its endpoints.
        const fraction = Number.isFinite(span)
            ? (value - min) / span
            : (value / 2 - min / 2) / (max / 2 - min / 2);
        return start + fraction * (end - start);
    };
}

function ticks([min, max]) {
    return [...new Set([min, min * 0.75 + max * 0.25, min / 2 + max / 2, min * 0.25 + max * 0.75, max])];
}

function categoryTicks(categories) {
    if (categories.length <= 6) {
        return categories;
    }
    return Array.from({ length: 6 }, (_, index) => categories[Math.round(index * (categories.length - 1) / 5)]);
}

function axisTitle(axis) {
    return axis.unit === "" ? axis.label : `${axis.label} (${axis.unit})`;
}

function createTable(document, chart, options, axes, formatX) {
    const details = htmlElement(document, "details");
    details.append(htmlElement(document, "summary", options.tableLabel ?? "View chart data"));
    const table = htmlElement(document, "table");
    const headings = htmlElement(document, "tr");
    for (const header of [options.seriesLabel ?? "Series", axisTitle(chart.xAxis), options.valueLabel ?? "Value"]) {
        const cell = htmlElement(document, "th", header);
        cell.setAttribute("scope", "col");
        headings.append(cell);
    }
    const head = htmlElement(document, "thead");
    head.append(headings);
    const body = htmlElement(document, "tbody");
    for (const item of chart.series) {
        const axis = axes.get(item.yAxis);
        for (const point of item.points) {
            const row = htmlElement(document, "tr");
            const unit = axis.unit ? ` (${axis.unit})` : "";
            row.append(
                htmlElement(document, "td", item.label),
                htmlElement(document, "td", formatX(point.x, chart.xAxis)),
                htmlElement(document, "td", point.y === null ? (options.missingLabel ?? "—") : `${point.y}${unit}`),
            );
            body.append(row);
        }
    }
    table.append(head, body);
    details.append(table);
    return details;
}

function render(document, chart, options) {
    if (chart.yAxes.length > 2) {
        throw new RangeError("The SVG renderer supports at most two Y axes.");
    }
    const theme = THEMES[options.theme ?? "light"];
    if (!Object.hasOwn(THEMES, options.theme ?? "light")) {
        throw new TypeError("Theme must be light or dark.");
    }
    const number = new Intl.NumberFormat(options.locale, { maximumSignificantDigits: 6 });
    const defaultX = value => {
        if (chart.xAxis.kind === "time") {
            return new Date(value).toISOString();
        }
        return chart.xAxis.kind === "number" ? number.format(value) : value;
    };
    const formatX = options.formatX ?? defaultX;
    const formatY = options.formatY ?? (value => number.format(value));
    const left = 96;
    const right = chart.yAxes.length === 1 ? WIDTH - 34 : WIDTH - 96;
    const axes = new Map(chart.yAxes.map(axis => [axis.id, axis]));
    const series = chart.series;
    const height = 385 + (series.length > 1 ? 24 * Math.ceil(series.length / 2) : 0);
    const categories = new Map(chart.xAxis.categories.map((value, index) => [value, index]));
    const slot = (right - left) / Math.max(1, categories.size);
    const xDomain = extent(series.flatMap(item => item.points.map(point => point.x)).filter(Number.isFinite));
    const x = chart.xAxis.kind === "category"
        ? value => left + slot * (categories.get(value) + 0.5)
        : scale(xDomain, left, right);
    const chartNode = svgElement(document, "svg", {
        viewBox: `0 0 ${WIDTH} ${height}`, width: "100%", role: "img", "aria-label": chart.title,
        fill: theme.ink, "font-family": "system-ui, sans-serif", "font-size": 13,
    });
    const add = (name, attributes, value) => chartNode.append(svgElement(document, name, attributes, value));
    const line = (x1, y1, x2, y2, stroke = theme.grid) => add("line", { x1, y1, x2, y2, stroke });
    const label = (x, y, value, anchor = "start") => add("text", { x, y, "text-anchor": anchor }, value);
    add("title", {}, chart.title);
    add("rect", { width: WIDTH, height, fill: theme.paper });
    add("text", { x: 24, y: 30, "font-size": 21, "font-weight": 600 }, chart.title);

    const yScales = new Map();
    chart.yAxes.forEach((axis, index) => {
        const onAxis = series.filter(item => item.yAxis === axis.id);
        const values = onAxis.flatMap(item => item.points.flatMap(point => point.y === null ? [] : [point.y]));
        if (onAxis.some(item => item.type === "bar")) {
            values.push(0);
        }
        const domain = extent(values);
        const y = scale(domain, BOTTOM, TOP);
        yScales.set(axis.id, y);
        const axisX = index === 0 ? left : right;
        const side = index === 0 ? "end" : "start";
        const labelX = axisX + (index === 0 ? -8 : 8);
        line(axisX, TOP, axisX, BOTTOM);
        label(axisX, TOP - 13, axisTitle(axis), index === 0 ? "start" : "end");
        for (const tick of ticks(domain)) {
            if (index === 0) {
                line(left, y(tick), right, y(tick));
            }
            label(labelX, y(tick) + 4, formatY(tick, axis), side);
        }
    });
    line(left, BOTTOM, right, BOTTOM);
    const xTicks = chart.xAxis.kind === "category" ? categoryTicks(chart.xAxis.categories) : ticks(xDomain);
    const timeWithinDay = chart.xAxis.kind === "time"
        && defaultX(xDomain[0]).split("T")[0] === defaultX(xDomain[1]).split("T")[0];
    for (const tick of xTicks) {
        const value = formatX(tick, chart.xAxis);
        const timeParts = chart.xAxis.kind === "time" && options.formatX === undefined ? value.split("T") : null;
        const display = timeParts === null ? value : timeParts[Number(timeWithinDay)];
        label(x(tick), BOTTOM + 21, display, "middle");
    }
    label((left + right) / 2, BOTTOM + 44, axisTitle(chart.xAxis), "middle");

    const bars = series.filter(item => item.type === "bar");
    const barWidth = slot * 0.7 / Math.max(1, bars.length);
    series.forEach((item, index) => {
        const color = theme.colors[index % theme.colors.length];
        const y = yScales.get(item.yAxis);
        const barOffset = item.type === "bar" ? (bars.indexOf(item) - bars.length / 2) * barWidth : 0;
        if (series.length > 1) {
            const legendX = 96 + (index % 2) * 295;
            const legendY = 388 + Math.floor(index / 2) * 24;
            line(legendX, legendY - 5, legendX + 16, legendY - 5, color);
            label(legendX + 23, legendY, item.label);
        }
        let last = null;
        for (const point of item.points) {
            if (point.y === null) {
                last = null;
                continue;
            }
            const cx = x(point.x);
            const cy = y(point.y);
            if (item.type === "bar") {
                add("rect", { x: cx + barOffset, y: Math.min(cy, y(0)), width: barWidth * 0.9,
                    height: Math.abs(cy - y(0)), fill: color });
                continue;
            }
            if (item.type === "line" && last !== null) {
                add("line", { x1: last.x, y1: last.y, x2: cx, y2: cy, stroke: color, "stroke-width": 2 });
            }
            add("circle", { cx, cy, r: 3, fill: color });
            last = { x: cx, y: cy };
        }
    });
    if (series.every(item => item.points.every(point => point.y === null))) {
        label((left + right) / 2, (TOP + BOTTOM) / 2, options.emptyLabel ?? "No data", "middle");
    }

    const element = htmlElement(document, "figure");
    element.style.margin = "0";
    element.append(chartNode);
    element.append(createTable(document, chart, options, axes, formatX));
    return {
        element,
        export: () => new document.defaultView.XMLSerializer().serializeToString(chartNode),
    };
}

export const svgRenderer = Object.freeze({
    capabilities: Object.freeze({
        maxYAxes: 2,
        seriesTypes: Object.freeze(["bar", "line", "scatter"]),
        exportFormats: Object.freeze(["svg"]),
    }),
    render,
});
