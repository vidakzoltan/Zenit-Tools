# Session

**Status: experimental.**

[STD-005 · Session lifecycle / Munkamenet-kezelés](../../docs/standards/STD-005/README.md)

[Standalone review / Önálló ellenőrzés](../../review/README.md#std-005--session-010-rc1)

Version `0.1.0-rc.1` requires PHP 7.1+ and `ext-session`. No external package
dependencies are required. Configure storage and cookie scope before calling
`SessionLifecycle::start`. The host sets deadlines and expires the browser
cookie on logout.

A `0.1.0-rc.1` kiadáshoz PHP 7.1 vagy újabb verzió és az `ext-session`
bővítmény kell. A hívó alkalmazás állítja be a tárolást, a süti hatókörét
és a lejáratot. Kijelentkezéskor a böngésző sütijét is az alkalmazás járatja le.

[Manifest / Jegyzék](../../review/session/manifest.tsv) · [SHA-256](../../review/session/manifest.sha256) · [CycloneDX](../../review/session/bom.json)
