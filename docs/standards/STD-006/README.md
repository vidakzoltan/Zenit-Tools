# STD-006 · Jogosultságkezelés / Authorization

**Jelölt / Candidate** · `zenit-tools/authorization` · `0.1.0-rc.1` · PHP 7.1+

[PermissionGate.php](../../../packages/authorization/src/PermissionGate.php) · [Próbák / Tests](../../../packages/authorization/tests/contract.php) · [BSL-1.0](../../../LICENSE)

## Magyar

A `PermissionGate::can($role, $action, $resource, $grants): bool` egyetlen
hitelesített szerepkör jogát ellenőrzi egy adott műveletre és erőforrásra.
Az alkalmazás minden kéréskor az aktuális, ellenőrzött szerepkört adja át.
A felhasználónév, a szerepkörök közötti rangsor és a globális kivételek
nem részei a döntésnek.

Az alkalmazás határozza meg, mely erőforrásra és milyen hatókörrel érvényes
a szerveroldali szabálytábla. A bejelentkezést, a tulajdonost, a vállalati
határt és a licencet külön ellenőrzi. Az ügyféltől érkező szerepkör vagy
engedélylista nem tekinthető hitelesnek. Ha bármelyik szükséges ellenőrzés
sikertelen, az alkalmazás tagadja meg a műveletet.

A táblában az első kulcs az erőforrás, a második a művelet. A kiválasztott
érték a megengedett szerepkörök nullától folytonosan indexelt listája.
A kódok a `[A-Za-z_][A-Za-z0-9_.:-]*` mintának felelnek meg a teljes
karakterláncon. Az összehasonlítás pontos és kisbetűérzékeny. A szükséges
átalakítás az alkalmazásban marad. A hiányzó, üres vagy hibás kiválasztott
lista tiltást eredményez akkor is, ha a hibát megelőzte egy egyező elem.
A kapu kizárólag a kért bejegyzést vizsgálja.

## Példa / Example

```php
use ZenitTools\Authorization\PermissionGate;

$grants = [
    'collection' => [
        'view' => ['reader', 'editor'],
        'publish' => ['editor'],
    ],
];
PermissionGate::can('reader', 'view', 'collection', $grants);    // true
PermissionGate::can('reader', 'publish', 'collection', $grants); // false
PermissionGate::can('editor', 'view', 'catalog', $grants);       // false
```

## English

`PermissionGate::can($role, $action, $resource, $grants): bool` represents the
subject by one current, authenticated role. The context is a trusted,
server-side map indexed by resource, then action. Only an exact match in
the selected list grants access. Missing, empty or malformed rules deny.
The whole selected list must contain valid codes at consecutive integer
keys starting at zero, even after a match. Unrelated rules are not evaluated.

Each code must match `[A-Za-z_][A-Za-z0-9_.:-]*` in full. Comparison is
case-sensitive without trimming, coercion, wildcards or role inheritance.
The application owns normalization and supplies the trusted policy for the
current scope. Resolve it again for each protected operation. Check identity,
tenant, ownership and any required entitlement separately. Never let a client
choose its own role or grant table. The decision uses no account name,
database, session, network, cache or global configuration.

## Helyi próba / Local evaluation

A jelölt a csomag saját Composer-leírójával helyi forrásból telepíthető.
Közvetlen próbához töltse be a `packages/authorization/src/PermissionGate.php`
fájlt. Önálló terjesztéskor a teljes licencet is mellékelni kell.

Use the local Composer package or require the class directly before running
the example. No external runtime package is needed. Retain the complete
license with redistributed source. Run the synthetic contract from the
repository root with `php -n packages/authorization/tests/contract.php`.
Compare both grants and denials against the application's existing checks
before adoption. This candidate has no approved release.
