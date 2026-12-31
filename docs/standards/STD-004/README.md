# STD-004 · Authentication and SSO / Hitelesítés és SSO

Experimental release / Kísérleti kiadás `0.1.0-rc.1` · PHP 7.1+ · [Authentication.php](../../../packages/authentication/src/Authentication.php)

[Manifest / Jegyzék](../../../review/authentication/manifest.tsv) · [SHA-256](../../../review/authentication/manifest.sha256) · [CycloneDX](../../../review/authentication/bom.json)

## Magyar

A helyi belépés és az SSO ugyanazt az ellenőrzött identitást adhatja át.
A hívó megbízható konfigurációból választ szolgáltatót. Az adapter ellenőrzi
a belépési adatokat vagy az SSO-bizonyítékot, a célalkalmazást, az időbeli
érvényességet és a visszavonást. Kérésből vagy csak dekódolt tokenből
közvetlenül tilos eredményt átadni. A közös kód nem ellenőriz aláírást.

Az `authenticate($expectedIssuer, $verify, $now = null)` egyszer hívja a
paraméter nélküli adaptert érvényes szolgáltatónév esetén. Csak az alábbi
mezőket vizsgálja. Hibánál, kivételnél vagy elutasításnál mindig `null`
az eredmény. Ilyenkor a korábban tárolt identitással sem adható hozzáférés.

| Mező | Feltétel |
| --- | --- |
| issuer | Pontosan egyezik az elvárt szolgáltatóval. |
| subject | A szolgáltatón belüli stabil azonosító. A `'0'` is érvényes. |
| active | Kizárólag logikai igaz. |
| expiresAt | Egész Unix-másodperc, szigorúan későbbi az ellenőrzés idejénél. |

Mindkét azonosító nem üres szöveg, ASCII vezérlőkarakter és szélső
ASCII szóköz nélkül. Az idő alapja a szerver órája, a harmadik paraméter
tesztelésre szolgál. A visszaadott tömb csak az issuer, subject és
expiresAt mezőket tartalmazza. A fiókot az első két mező együtt azonosítja.
A tömb önmagában nem használható belépési igazolásként másik alkalmazásban.

A `logout($revoke)` a szolgáltatói visszavonás eredményét jelzi. Csak a
logikai igaz jelent sikert. Az alkalmazás sikertelen visszavonáskor is
megszünteti a helyi munkamenetet (STD-005), és külön kezeli a hibát.
A jogosultság (STD-006) és a licenc (STD-008) külön döntés.

## English

Load the linked file with `require_once`. The trusted, argument-free adapter
verifies credentials or SSO proof, intended recipient, validity and revocation
on each check. Never pass request data or merely decoded claims as its result.
Use a configured issuer. This component performs no signature verification.

```php
use ZenitTools\Authentication\Authentication;

$identity = Authentication::authenticate('example', function () {
    // Synthetic response from a trusted verifier
    return ['issuer' => 'example', 'subject' => '42',
            'active' => true, 'expiresAt' => time() + 60];
});
```

Only strict boolean true for active, an exact issuer match, a stable subject
and integer expiry strictly after server time in Unix seconds are accepted.
Both identifiers must be nonempty strings without ASCII controls or leading
or trailing ASCII spaces. The optional third argument supplies test time.
An invalid issuer skips verification. Any rejection or thrown error returns
null. Deny access even if a cached identity exists. Success returns only
issuer, subject and expiresAt. Key accounts by the issuer and subject pair.
This result is neither a portable credential nor an authorization or license grant.

Logout calls the supplied revoker once. Only boolean true confirms success.
Exceptions and other values return false. Always end the local session
independently and handle any remote failure.

Run `php packages/authentication/tests/contract.php` from the repository root.
