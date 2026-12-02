function text(value, field) {
    if (typeof value !== "string" || value.trim() === "") {
        throw new TypeError(`${field} must be a non-empty string.`);
    }
    return value;
}

function array(value, field) {
    if (!Array.isArray(value)) {
        throw new TypeError(`${field} must be an array.`);
    }
    return Array.from(value);
}

function unique(values, field) {
    const entries = new Set(values);
    if (entries.size !== values.length) {
        throw new TypeError(`${field} must be unique.`);
    }
    return entries;
}

export function normalizeChart(definition) {
    if (definition?.version !== 1) {
        throw new TypeError("Unsupported chart model version.");
    }
    const kind = definition.xAxis?.kind;
    if (!["category", "number", "time"].includes(kind)) {
        throw new TypeError("xAxis.kind must be category, number or time.");
    }
    const unit = definition.xAxis.unit ?? (kind === "time" ? "UTC" : "");
    if (typeof unit !== "string" || (kind === "number" && typeof definition.xAxis.unit !== "string")) {
        throw new TypeError("A numeric X axis must declare its unit. Use an empty string for unitless values.");
    }
    const categories = kind === "category"
        ? array(definition.xAxis.categories, "xAxis.categories").map(label => text(label, "Category label"))
        : [];
    const categoryLabels = unique(categories, "Category labels");
    const xAxis = Object.freeze({
        kind,
        label: text(definition.xAxis.label, "xAxis.label"),
        unit,
        categories: Object.freeze(categories),
    });

    const yAxes = array(definition.yAxes, "yAxes").map(axis => {
        if (typeof axis?.unit !== "string") {
            throw new TypeError("Each Y axis must declare its unit. Use an empty string for unitless values.");
        }
        return Object.freeze({ id: text(axis.id, "Y axis ID"), label: text(axis.label, "Y axis label"), unit: axis.unit });
    });
    if (yAxes.length === 0) {
        throw new TypeError("At least one Y axis is required.");
    }
    const axisIds = unique(yAxes.map(axis => axis.id), "Y axis IDs");

    const series = array(definition.series, "series").map(item => {
        if (!["bar", "line", "scatter"].includes(item?.type)) {
            throw new TypeError("Series type must be bar, line or scatter.");
        }
        if ((item.type === "bar" && kind !== "category") || (item.type === "scatter" && kind === "category")) {
            throw new TypeError("Bars require a category axis, and scatter requires a number or time axis.");
        }
        if (!axisIds.has(item.yAxis)) {
            throw new TypeError("Series references an unknown Y axis.");
        }
        const points = array(item.points, "series.points").map(point => {
            const x = point?.x;
            const y = point?.y;
            if (kind === "category" ? !categoryLabels.has(x) : !Number.isFinite(x)) {
                throw new TypeError("Point X must match the declared X axis.");
            }
            if (kind === "time" && (!Number.isSafeInteger(x) || Math.abs(x) > 8_640_000_000_000_000)) {
                throw new TypeError("Point X must be a valid UTC epoch millisecond.");
            }
            if (y !== null && !Number.isFinite(y)) {
                throw new TypeError("Point Y must be a finite number or null.");
            }
            return Object.freeze({ x, y });
        });
        if (item.type === "bar") {
            unique(points.map(point => point.x), "Bar categories within a series");
        }
        return Object.freeze({
            id: text(item.id, "Series ID"),
            label: text(item.label, "Series label"),
            type: item.type,
            yAxis: item.yAxis,
            points: Object.freeze(points),
        });
    });
    unique(series.map(item => item.id), "Series IDs");
    return Object.freeze({
        version: 1,
        title: text(definition.title, "title"),
        xAxis,
        yAxes: Object.freeze(yAxes),
        series: Object.freeze(series),
    });
}
