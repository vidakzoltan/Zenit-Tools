# STD-001 — Startup preflight, candidate v0.1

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
mandatory. This is a candidate source contract, not a published package.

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
fájlokat hagyd ki az indulási tervből.

## Standalone review / Önálló kiadási jelölt

[0.1.0-rc.1 files](../../../review/bootstrap/manifest.tsv) ·
[SHA-256](../../../review/bootstrap/manifest.sha256) ·
[CycloneDX](../../../review/bootstrap/bom.json)

Run `python3 tools/bootstrap_candidate.py` from the repository root.
It checks the three reviewed inputs and rehearses the release layout in a
temporary directory. The offline Composer test installs the staged package
with the license text as `LICENSE`, removes the source and tests both failed
and successful startup. No additional PHP package is required.

A külön jegyzék az STD-001 három fájljára érvényes. A forrás commitját és a
PHP-verziót a fenti CycloneDX-leltár rögzíti. A próbafuttatás ideiglenes
könyvtárban ellenőrzi a csomagot. A kiadás külön tulajdonosi jóváhagyásra vár.
