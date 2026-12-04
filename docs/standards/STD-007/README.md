# STD-007 — Request security, candidate v0.1 contract

## Purpose and API

`packages/security` has no runtime dependency beyond PHP 8.2+. It offers
`CsrfTokens::issue(&$session, key)`, `verify(session, submitted, key)` and
`rotate(&$session, key)`. The caller provides a server-side session array and
the name of its token slot. Tokens are 32 random bytes encoded as lowercase
hexadecimal; verification requires a valid stored token and a valid submitted
token and compares them with `hash_equals`. Rotation invalidates the previous
token, e.g. after login or privilege change. Verification returns `false` for
malformed or missing input. The consumer decides which state-changing requests
need a token and maps failure to an HTTP response. Reading request globals,
starting sessions, redirects and token transport are not part of this package.

`HtmlEscaper::text(value)` encodes HTML text and quoted HTML attribute values
with `ENT_QUOTES | ENT_SUBSTITUTE` and UTF-8. It does not validate URLs, JavaScript,
CSS, HTML markup or database identifiers. Callers must use the right encoder
for their output context. It has no theme, form or UI component.

## Compatibility and adoption

This is candidate source, not a released package. Proposed contract revision
0.1 is not a registry or release version. A consumer must retain its own
cookie/SameSite/session fixation policy (STD-005), authentication (STD-004)
and endpoint authorization (STD-006). The two synthetic consumer tests prove
token isolation, type rejection, revocation and escaping. Each real consumer
must additionally test its own HTTP request method/field mapping and session
renewal/logout behavior before replacing an existing guard.

## Magyar összefoglaló

A csomag a szerveroldali munkamenetben tárolt CSRF-token létrehozását,
ellenőrzését és cseréjét, valamint a HTML szöveg és idézőjeles attribútum
kódolását valósítja meg. A session, a POST-mező, a hibaválasz és az oldal
megjelenítése az alkalmazás felelőssége. A kód jelölt, nem kiadott standard.
