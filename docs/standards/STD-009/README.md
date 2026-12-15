# STD-009 — JSON error handling, candidate v0.1

`packages/error-handling` provides `ZenitTools\ErrorHandling\JsonError` on
PHP 8.2+, with no dependency beyond PHP. Load `src/JsonError.php` directly
or use the provided Composer autoload metadata for a checkout.

`JsonError::send(int $status, string $publicError, ?string $diagnosticCode = null): never`
accepts HTTP status 400–599. It sends `application/json; charset=utf-8`,
`Cache-Control: no-store`, and exactly `{"ok":false,"error":"…"}`, then exits.
The caller supplies public text or a machine code. Invalid UTF-8 bytes in the
public field are replaced rather than producing an empty response.

An optional fixed diagnostic identifier matches `[A-Z][A-Z0-9_]{0,63}`.
It is written to PHP's configured error log, not the response. Invalid status
or diagnostic syntax throws before the function logs or sends a response.
Call before sending any output. Callers must never pass exception messages,
request input or credentials as public errors or diagnostics. The helper does
not classify exceptions, translate text, install an exception handler, log
request context or handle successful responses. Keep existing API envelopes
that differ from this contract in their own adapters.

Run `php packages/error-handling/tests/contract.php`. A development pilot may
use a byte-identical checkout snapshot pinned by commit and SHA-256. This is
not a distribution release. Packaging approval, dependency license review, independent
consumer validation and release identity remain separate steps.

The optional browser source `packages/error-handling/src/browser-json-response.js`
exposes `window.ZenitToolsJsonResponse.readJson(fetchResponse, options)` as a
classic script and the same API via CommonJS for tests. The caller supplies
`invalidResponseMessage` and `unavailableMessage`. It returns parsed JSON for
successful HTTP responses. For a non-2xx JSON response with a nonempty string
`error`, it rejects with that existing server error; it never changes the PHP
envelope. A non-JSON response or invalid JSON rejects with a safe caller
fallback (`unavailableMessage` for HTTP 503; `invalidResponseMessage` otherwise),
with `error.isResponseFallback === true`. Response bodies from HTML or plain
text are not displayed. The caller owns its UI wording and any checks on the
successful JSON shape. Run `node --test packages/error-handling/tests/browser-json-response.test.js`.

## Magyarul

A jelölt komponens változatlan `ok: false` és `error` mezőkkel ad JSON-hibát.
A státuszt és a közönségnek szánt szöveget vagy hibakódot a hívó választja.
A diagnosztikai kód opcionális és kizárólag a szervernaplóba kerül. Nyers
kivétel, kérésadat és hitelesítő adat egyik mezőbe sem való. A megfelelő
státuszt az alkalmazás határozza meg. A sikeres válaszok, a meglévő
hibasémák és a belépés nem részei ennek a csomagnak.

A forrás függőségmentes PHP 8.2+ jelölt, nem jóváhagyott kiadás.
A böngészős JS-segéd a sima szöveges vagy HTML-es, illetve hibás JSON-t
visszaadó HTTP 503-at a hívó által megadott üzenettel jelzi. A meglévő,
érvényes PHP JSON-hibakódot átadja az alkalmazásnak.
