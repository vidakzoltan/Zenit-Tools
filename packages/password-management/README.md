# Password management / Jelszókezelés

**Status: candidate.** [STD-033 contract / Szerződés](../../docs/standards/STD-033/README.md)

PHP 8.2+ with ext-hash. Load [PasswordManagement.php](src/PasswordManagement.php)
directly or use the package's PSR-4 mapping. The caller supplies the authenticated
identity, trusted link state, a blocklist and transactional persistence.
The candidate has no dependency on a database, mail service or session provider.

A csomag jelszólenyomatot képez, ellenőrzi a korábbi jelszót és az egyszer
használható hivatkozásokat. Az alkalmazás ellenőrzi a jogosultságot és
a címzettet, gondoskodik a tárolásról, a kézbesítésről és a munkamenetek
visszavonásáról. A forrás kipróbálható, kiadás még nem történt.

```sh
php -n -d allow_url_fopen=0 packages/password-management/tests/contract.php
```
