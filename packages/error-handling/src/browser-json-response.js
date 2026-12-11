/* STD-009 candidate: browser-side handling for a fetch JSON response. */
(function (root) {
  'use strict';

  function fallback(message) {
    const error = new Error(message);
    error.isResponseFallback = true;
    return error;
  }

  async function readJson(response, options = {}) {
    if (!response || !response.headers || typeof response.headers.get !== 'function') {
      throw new TypeError('Expected a fetch Response.');
    }

    const invalidMessage = options.invalidResponseMessage || 'Invalid JSON response.';
    const unavailableMessage = options.unavailableMessage || 'Service temporarily unavailable.';
    const contentType = (response.headers.get('content-type') || '').split(';', 1)[0].trim().toLowerCase();
    const isJson = contentType === 'application/json' || contentType.endsWith('+json');
    const fallbackMessage = response.status === 503 ? unavailableMessage : invalidMessage;

    // Do not display or attempt to interpret a proxy's plain-text/HTML error page.
    if (!isJson) throw fallback(fallbackMessage);

    let data;
    try {
      data = await response.json();
    } catch (_) {
      throw fallback(fallbackMessage);
    }

    if (!response.ok) {
      if (data && typeof data === 'object' && typeof data.error === 'string' && data.error.trim()) {
        throw new Error(data.error);
      }
      throw fallback(fallbackMessage);
    }

    return data;
  }

  const api = Object.freeze({ readJson });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ZenitToolsJsonResponse = api;
})(typeof window !== 'undefined' ? window : null);
