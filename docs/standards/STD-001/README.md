# STD-001 — Startup preflight, experimental 0.1.0-rc.1

`ZenitTools\Bootstrap\StartupPlan::prepare($root, $phases, $requiredExtensions = [])`
checks declared PHP files and runtime extensions before the caller starts
its application. It needs only PHP 7.1+. Load `packages/bootstrap/src/StartupPlan.php`
directly or use the checkout's Composer autoload metadata.

- Use an absolute, existing application root and a non-empty ordered map of
  lower-case phase names to ordered lists of root-relative PHP paths. Paths
  use forward slashes and simple ASCII components without dots other than
  the `.php` suffix. Repeated paths, including case-only variations, are
  rejected. Pass only deployment-owned declarations, never request inputs.
- If all checks pass, the return value maps the same phases to absolute
  paths in the same order. No PHP file is executed by `prepare()`.
  The caller loads paths with its own `require` or `require_once`.
  This preserves PHP include scope and lets the application perform its own
  setup steps between phases.
- `RuntimeException` reports a stable message
  (`BOOTSTRAP_INVALID_PLAN`, `BOOTSTRAP_ROOT_UNAVAILABLE`,
  `BOOTSTRAP_FILE_UNAVAILABLE`, or `BOOTSTRAP_EXTENSION_UNAVAILABLE`)
  without disclosing paths or values. Do not treat preflight as a filesystem
  trust boundary, syntax validator or guarantee against concurrent file changes.

The application still owns settings, optional modules, session, authentication,
database connections, router, HTTP responses and runtime side effects. Optional
files are outside the required plan unless the caller deliberately makes them
mandatory.

Run `php packages/bootstrap/tests/contract.php`.

## Magyarul

A komponens előre ellenőrzi a kötelező PHP-fájlokat és az explicit módon kért
kiterjesztéseket. Az alkalmazás megtartja a fázisokat, a betöltési sorrendet és
a fájlok eredeti PHP-hatókörét. A motor egyetlen fájlt sem futtat, nem nyit
munkamenetet és nem hoz létre adatbázis-kapcsolatot. Hiány esetén rögzített
hibakódot ad. A router, a helyi útvonalak és a konfiguráció az alkalmazásé.

## Integration / Bekötés

```php
use ZenitTools\Bootstrap\StartupPlan;

// The application already loaded Composer or required StartupPlan.php.
$plan = StartupPlan::prepare(__DIR__, [
    'entry' => ['includes/settings.php'],
    'dependencies' => getenv('USE_SESSION') === '1' ? ['lib/Session.php'] : [],
    'core' => ['includes/service.php'],
], ['session']);
require $plan['entry'][0];
// Application setup can load the checked session dependency here.
require_once $plan['core'][0];
```

Declare nested imports needed during startup in a check-only phase. Their
original owners still load them. A disabled feature can use an empty list.
Keep optional modules and files loaded only on demand out of the mandatory
plan. Failures must stop initialization before any session or database work.

A beágyazott függőséget az eredeti hívó tölti be. Az előellenőrzésben a
bekapcsolt funkció kötelező fájljai szerepelnek. Kikapcsolt funkcióhoz üres
lista adható. Az opcionális modulokat és a csak későbbi művelethez szükséges
fájlokat hagyja ki az indulási tervből.

## Installation

The [manifest](../../../review/bootstrap/manifest.tsv) pins exactly three files from
[`091e72990ad042efd1c78450c6a926dd17e2ecf7`](https://github.com/vidakzoltan/Zenit-Tools/tree/091e72990ad042efd1c78450c6a926dd17e2ecf7).
The [inventory](../../../review/bootstrap/bom.json) records the package version,
BSL-1.0 license and PHP requirement. There are no additional package dependencies.

1. Check the SHA-256 of the manifest against
   `44f72565962ab6fd635a8edc84d9498555013e492d74532462d35d0097144d09`.
   Verify the three files with `sha256sum -c review/bootstrap/manifest.tsv` from the repository root.
2. Copy only the listed files under `packages/bootstrap/`, keeping their
   directory structure. Save the complete
   `text` value of `json/standards/source-license.json` as `LICENSE` alongside
   `composer.json`. Keep source bytes unchanged.
3. Require `src/StartupPlan.php` directly or use a Composer path repository
   for the copied directory. Set `options.versions` to
   `{"zenit-tools/bootstrap":"0.1.0-rc.1"}` and require that exact package version.
   The [offline installation test](../../../tests/test_candidate_review.py)
   demonstrates the path repository. The descriptor retains its original
   candidate description to preserve the reviewed bytes.
4. To roll back, restore the previous package and consumer lock together.
   For removal, first restore the caller's previous startup checks, then
   remove the dependency and its autoload entry.

## Telepítés

Az önálló csomag PHP 7.1-től használható. A fenti SHA-256 értékkel ellenőrizze
a jegyzéket, majd a `sha256sum -c review/bootstrap/manifest.tsv` paranccsal mindhárom fájlt.
Másolja át a csomag könyvtárát, és mentse a licenc JSON `text` mezőjének
teljes tartalmát a `composer.json` melletti `LICENSE` fájlba.
A `src/StartupPlan.php` közvetlenül betölthető. Composer esetén helyi
`path` tárolóban rögzítse a fenti verziót. A kiadás kísérleti.

Visszaállításkor a korábbi csomagot és a fogyasztó verziórögzítését együtt
állítsa vissza. Eltávolítás előtt állítsa vissza a hívó saját indítási ellenőrzését.
A forrás ellenőrzéséhez a repó gyökeréből futtassa a `python3 tools/bootstrap_candidate.py`
és a `python3 tools/release_manifest.py verify` parancsot. A két lenyomatnak egyeznie kell.
