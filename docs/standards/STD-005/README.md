# STD-005 · Session lifecycle / Munkamenet-kezelés

Experimental release / Kísérleti kiadás `0.1.0-rc.1` · PHP 7.1+ · ext-session · [SessionLifecycle.php](../../../packages/session/src/SessionLifecycle.php)

[Manifest / Jegyzék](../../../review/session/manifest.tsv) · [SHA-256](../../../review/session/manifest.sha256) · [CycloneDX](../../../review/session/bom.json)

## Magyar

A hívó állítja be a nevet, a tárolót, az útvonalat, a domaint és az élettartamot.
Az alkalmazás saját megbízható HTTPS-döntését adja át. A PHP fájlos tárolóját
teszteljük. Egyedi kezelőnél külön igazolni kell az azonosító ellenőrzését.

- A `start($https, $preserveCacheHeaders = false)` kizárólag inaktív, indítható
  állapotból fut. Szigorú azonosítókezelést, csak sütis átvitelt és HttpOnly
  jelzőt kér, kikapcsolja az URL-es továbbítást. HTTPS esetén Secure kell.
  Meglévő Secure beállítást nem lazít. PHP 7.3-tól az üres SameSite érték Lax lesz.
  A második paraméterrel az alkalmazás maga adhatja meg a gyorsítótárazási fejléceket.
- A `rotate()` aktív munkamenetben az adatok megőrzésével törli a régi
  azonosítót. A hívó a siker előtt ne adjon új hozzáférést. A párhuzamos,
  régi azonosítót használó kéréseket külön kell tesztelni.
- A `validUntil($deadline, $now = null)` pozitív, kizárólagos Unix-határt vár
  másodpercben. Az egyenlőség már lejárat. A szerver órája tesztnél helyettesíthető.
- A `destroy()` aktív állapotban kiüríti a helyi adatokat és kéri a szerveroldali
  törlést. A böngészős sütit a hívó járatja le az eredeti hatókörrel.

Hamis eredménynél a művelet nem igazolt. Indítási hiba után ne próbálkozzon
a hívó lazább beállításokkal. A részleges kijelentkezés az alkalmazás saját
mezőit törli, majd azonosítót cserélhet. A hitelesítés, jogosultság és licenc
külön ellenőrzés. A süti élettartama önmagában nem hozzáférési engedély.

## English

Load the linked source with `require_once`. Configure name, storage, cookie
scope and lifetime before starting. The host resolves trusted HTTPS and owns
authorization, timeouts, browser cookie deletion and external revocation.
Use a handler that validates session IDs. Tests use PHP file storage.

`start($https, $preserveCacheHeaders = false)` requires PHP_SESSION_NONE and
unsent headers. It requests strict IDs, cookies only, no URL propagation,
HttpOnly, Secure on HTTPS and Lax for unset SameSite on PHP 7.3+.
The optional flag leaves cache headers to the caller. Never retry with
weaker settings on failure. Rotate an active ID before granting access with
`rotate()`. It preserves data and deletes the old ID. Test concurrent requests
before rollout. `validUntil($deadline, $now = null)` checks an exclusive,
positive Unix deadline in seconds against server or injected time.
`destroy()` clears an active session and requests server deletion. Use only
for whole-session logout. False means the operation was not confirmed.

Run `php packages/session/tests/contract.php` in an isolated CLI process.
