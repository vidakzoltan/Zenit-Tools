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
