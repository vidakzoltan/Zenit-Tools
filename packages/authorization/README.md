# Authorization

**Status: candidate** · PHP 7.1+ · BSL-1.0

The [STD-006 contract](../../docs/standards/STD-006/README.md) defines
the role, action, resource and trusted policy used by
[`PermissionGate::can`](src/PermissionGate.php). Only an explicit match
in a valid role list grants access. The caller verifies the identity and
selects the policy for the current scope.

A kapu az alkalmazás által megadott, hitelesített szerepkört vizsgálja.
Az adott művelethez és erőforráshoz tartozó lista hiányában megtagadja
a hozzáférést. A jelölt közvetlenül, adatbázis és külső csomag nélkül
kipróbálható.

Run `php -n packages/authorization/tests/contract.php` from the repository root.
