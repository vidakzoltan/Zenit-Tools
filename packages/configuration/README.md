# Configuration

**Status: candidate.**

Standard reference: STD-003. See the [standard catalog](../../docs/standards/STANDARD-CATALOG.md).

The [source contract](../../docs/standards/STD-003/README.md) defines
PHP environment settings for text and explicit opt-in flags.

The [standalone review](../../review/configuration/manifest.tsv) covers
`zenit-tools/configuration` version `0.1.0-rc.1` for PHP 7.1 or later.
The three files include the full BSL-1.0 license. See the
[verification steps](../../review/README.md#std-003--configuration-010-rc1-candidate).

A csomagjelölt szöveges beállításokat és kapcsolókat olvas. A hiányzó
kulcsnál az alapértéket adja vissza, a megadott üres értéket megőrzi.
A kapcsolót csak a pontosan `1` értékű szöveg engedélyezi.
