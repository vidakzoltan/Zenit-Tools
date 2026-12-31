# STD-003 · Environment settings / Környezeti beállítások

## English

Experimental release `0.1.0-rc.1` for PHP 7.1 and later. Load
`packages/configuration/src/EnvironmentSettings.php` with `require_once`.
The component has no package or service dependencies.

| API | Contract |
| --- | --- |
| `EnvironmentSettings::text($name, $default = '', $read = null)` | Trim a configured string with PHP `trim`. Use the default verbatim when the key is absent. An empty configured value remains empty. |
| `EnvironmentSettings::enabled($name, $read = null)` | Enable only for the exact string `'1'`. |

Both use `getenv($name)` unless the caller injects a reader. The reader
returns a string or `false` for absence. A type mismatch raises
`UnexpectedValueException` with `CONFIGURATION_SOURCE_INVALID` and no
configuration value in the error. A reader exception propagates to the caller.
Callers supply trusted setting names and own file configuration, override order,
range and domain validation, and credentials. Use the text operation for settings
where trimming is part of the application contract.

```php
use ZenitTools\Configuration\EnvironmentSettings;

$title = EnvironmentSettings::text('EXAMPLE_TITLE', 'Sample');
$preview = EnvironmentSettings::enabled('EXAMPLE_PREVIEW');
```

Run `php packages/configuration/tests/contract.php` to test an injected
reader and the CLI environment with synthetic values.

### Standalone release

The [file list](../../../review/configuration/manifest.tsv) for
`zenit-tools/configuration` `0.1.0-rc.1` has SHA-256
`234d09968989de85152287d8e9eb070cbf77e1ab9d140b78171f3ca16a2b6b10`.
The [inventory](../../../review/configuration/bom.json) records the source commit.
Keep the manifest outside the three-file payload. From the repository root,
verify a clean copy before loading any PHP code or installing dependencies.

```sh
python3 tools/release_manifest.py --root /path/to/copy verify-installed \
  --manifest review/configuration/manifest.tsv \
  --sha256 234d09968989de85152287d8e9eb070cbf77e1ab9d140b78171f3ca16a2b6b10
```

The copy contains `json/standards/source-license.json`,
`packages/configuration/composer.json` and
`packages/configuration/src/EnvironmentSettings.php` at their original paths.
Keep the complete BSL-1.0 license with the PHP package when installing it separately.
Pin the release commit, version and manifest digest in the consumer. To roll back,
restore the previous adapter and its matching lock and files together. Recheck
missing, empty and explicit opt-in settings before enabling the caller.

## Magyar

Kísérleti kiadás (`0.1.0-rc.1`) PHP 7.1-től. A fenti forrásfájl `require_once`
betöltése elegendő. A `text()` PHP `trim` szerint vágja le a beállított
érték széleit. Hiányzó kulcsnál változatlanul hagyja az alapértéket,
az explicit üres értéket üresen adja vissza. Az `enabled()` kizárólag a
pontosan `'1'` értéknél ad igazat.

A forrás alapértelmezésben `getenv()`. Az átadott olvasó szöveget vagy
hiány esetén `false`-t adhat. Hibás típusnál az egységes hibakód
`CONFIGURATION_SOURCE_INVALID`, az érték kihagyásával. Az olvasó kivételeit
a hívó kezeli. Az alkalmazás választja ki a megbízható kulcsokat, a
fájlforrásokat és sorrendjüket, valamint a tartomány- és üzleti ellenőrzést.
A hitelesítési adatok kezeléséért továbbra is az alkalmazás felel.

### Önálló kiadás

A `0.1.0-rc.1` kiadás három fájlja a teljes licenc, a Composer-leíró és
az `EnvironmentSettings.php`. A fenti parancsnál a `/path/to/copy` helyére
a három fájlt eredeti könyvtárszerkezetben tartalmazó mappa útvonala kerül.
Az ellenőrzés a csomagon kívüli jegyzéket használja. A PHP-fájl betöltése
előtt ellenőrzi a fájlok nevét, számát és tartalmát. Az alkalmazásban rögzíteni kell
a kiadási commitot, a verziót és a jegyzék lenyomatát. Visszaállításkor együtt
állítsd vissza a korábbi adaptert, fájlokat és verziórögzítést. Ellenőrizd a
hiányzó és az üres beállítást, valamint a kapcsoló pontos értékét.
