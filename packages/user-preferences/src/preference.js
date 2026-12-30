/* A host-owned storage key with guarded access and an optional decoder. */
(function (root) {
    'use strict';

    function preference(getStorage, key) {
        if (typeof getStorage !== 'function' || typeof key !== 'string' || !key.trim()) {
            throw new TypeError('Expected a storage provider and a non-empty scoped key.');
        }
        return Object.freeze({
            read(fallback, decode = value => value) {
                try {
                    const value = getStorage().getItem(key);
                    return typeof value === 'string' ? decode(value) : fallback;
                } catch {
                    return fallback;
                }
            },
            write(value) {
                if (typeof value !== 'string') return false;
                try {
                    getStorage().setItem(key, value);
                    return true;
                } catch {
                    return false;
                }
            },
            remove() {
                try {
                    getStorage().removeItem(key);
                    return true;
                } catch {
                    return false;
                }
            },
        });
    }

    const api = Object.freeze({ preference });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.ZenitToolsPreferences = api;
})(typeof window !== 'undefined' ? window : null);
