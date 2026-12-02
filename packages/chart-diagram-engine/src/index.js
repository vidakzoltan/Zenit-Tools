import { normalizeChart } from "./chart-model.js";
import { svgRenderer } from "./svg-renderer.js";

export { normalizeChart, svgRenderer };

export function mountChart(container, definition, options = {}) {
    const { renderer = svgRenderer, ...initialOptions } = options;
    const document = container.ownerDocument;
    let settings = initialOptions;
    let current = renderer.render(document, normalizeChart(definition), settings);
    container.append(current.element);

    function active() {
        if (current === null) {
            throw new Error("The chart has been destroyed.");
        }
        return current;
    }

    return Object.freeze({
        update(nextDefinition, nextOptions = {}) {
            const previous = active();
            const nextSettings = { ...settings, ...nextOptions };
            const next = renderer.render(document, normalizeChart(nextDefinition), nextSettings);
            previous.element.replaceWith(next.element);
            current = next;
            settings = nextSettings;
            previous.dispose?.();
        },
        export(format) {
            const result = active();
            if (!renderer.capabilities.exportFormats.includes(format)) {
                throw new RangeError("The renderer does not support this export format.");
            }
            return result.export(format);
        },
        destroy() {
            const previous = current;
            current = null;
            previous?.element.remove();
            previous?.dispose?.();
        },
        capabilities: renderer.capabilities,
    });
}
