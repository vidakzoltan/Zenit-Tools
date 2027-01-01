# STD-033 · Password management / Jelszókezelés

**Candidate / Jelölt** · PHP 8.2+ · ext-hash · [Source / Forrás](../../../packages/password-management/src/PasswordManagement.php) · [Contract tests / Próbák](../../../packages/password-management/tests/contract.php)

## Contract

Load the class directly with `require_once` or use the PSR-4 mapping.
The caller supplies a trusted policy. The default minimum is 15 Unicode code
points. An explicit integer from 8 through 72 is accepted. Choose the minimum
for the actual authentication context. New passwords must fit 72 UTF-8 bytes.
Invalid UTF-8, NUL, CR, LF and all-whitespace strings are rejected. Leading
and trailing spaces are significant. The library never normalizes or trims.

```php
use ZenitTools\PasswordManagement\PasswordManagement;

$policy = new PasswordManagement();
$token = PasswordManagement::issueToken();
$digest = PasswordManagement::digest($token);
$minutes = PasswordManagement::lifetimeMinutes(PasswordManagement::RESET);
```

- `verify(password, hash)` uses PHP password verification independently of
  the new-password minimum. It rejects empty credentials, embedded NUL and
  inputs longer than 72 bytes for bcrypt. The caller limits request sizes.
- For a personal change, lock the account and verify the current password
  before calling `replace(previousHash, password, confirmation, isBlocked, saveAndRevoke)`.
  For a first password pass null as the previous hash after accepting the
  invitation. For recovery pass the current hash after confirming the link.
  The blocklist callback must return false. Reuse of the current password
  is rejected. The last callback receives only the PHP `PASSWORD_DEFAULT`
  hash and must return true after saving it and revoking old sessions.
- `issueToken()` creates 32 random bytes as lowercase hex. Deliver only to
  the authorized recipient. Store `digest(token)` (SHA-256) alongside a
  trusted subject, application, purpose, recipient binding and deadline.
  `INVITATION` and `ADDRESS` last up to 1440 minutes and `RESET` up to 30.
  A reset requires a previously verified address. Confirming an address
  alone never authorizes a password change.
- On a confirmed submission, begin a transaction, lock the account and
  request, and recheck identity, revocation, recipient and permissions.
  Call `consume(purpose, audience, token, locked, claim)` with the original
  token. Derive the expected purpose from the operation and the audience
  from trusted configuration. Use the record below from the store.
  `claim(digest)` must atomically consume exactly the matching live request
  and return true only once. Apply the authorized change and revoke other
  requests in the same transaction. Roll back on any failure, including
  exceptions from callbacks. A read-only link preview never calls consume.

| Locked field | Required value |
| --- | --- |
| `purpose`, `audience`, `digest` | Exact purpose, nonempty application identifier and stored digest |
| `remainingSeconds` | Positive integer from the authoritative clock, at most the purpose lifetime |
| `hasPassword` | Boolean false for first use and true for reset or address confirmation |
| `invitationAllowed` | Boolean true for a currently authorized invitation |
| `verifiedAddress` | Boolean true for a reset to the same verified address |

Rejected operations throw `DomainException`. Invalid minimums throw
`InvalidArgumentException`. Callbacks must protect their arguments and never
log tokens, passwords or hashes. The adapter owns rate limits, uniform
recovery responses, secure transport, delivery, storage and atomicity.
STD-004 checks identity. STD-005 controls local sessions. STD-006 covers
permissions and STD-007 covers form protection.

## Magyar szerződés

A minimum alapértéke 15 Unicode-karakter, a hívó 8 és 72 között választhat.
Az új jelszó legfeljebb 72 UTF-8-bájt. A szóközök megmaradnak. Üres, kizárólag
üres karakterekből álló, hibás kódolású, NUL-t vagy sortörést tartalmazó új
jelszó nem fogadható el. A `verify` a korábbi lenyomatnál az eredeti jelszót
ellenőrzi, a később bevezetett minimumot csak a `replace` érvényesíti.

Saját cserekor a zárolt profil jelenlegi jelszavát ellenőrizni kell.
A tiltólista eredménye kizárólag logikai hamis lehet. A mentés csak akkor
adhat logikai igazat, ha a lenyomat mentése és a korábbi munkamenetek
visszavonása együttesen sikerült. Az első jelszónál a régi lenyomat null.

A meghívó és a címigazolás legfeljebb 24 óráig, a helyreállítás 30 percig
érvényes. A címigazolás önmagában nem jogosít jelszócserére. A tárolóba csak
a kód lenyomata kerül. A `consume` a beküldött kódot a fenti táblázat szerinti,
szerveroldalon zárolt állapottal veti össze. A kézbesítést, a címzettet és
a meghívó jogosultságát a hívó ellenőrzi. Helyreállítást csak a korábban
igazolt címre engedhet. A link megnyitása nem váltja be a kódot.

A beváltó függvénynek a még érvényes kérelmet pontosan egyszer kell lefoglalnia.
A kérelem törlése, a módosítás és a korábbi kérelmek visszavonása egy
tranzakcióhoz tartozik. Hibánál a teljes műveletet vissza kell görgetni.
A hívó felel a kéréskorlátért, a fiók létezését elfedő válaszért és az
érzékeny értékek naplózásának tiltásáért.

## Verification / Ellenőrzés

```sh
php -n -d allow_url_fopen=0 packages/password-management/tests/contract.php
```

The two synthetic consumers cover credential replacement and a single-use
link store. Concurrent redemption must also be tested in the consuming store.
A két önálló próba mellett az alkalmazás saját tárolójában a párhuzamos
beváltást is ellenőrizni kell.
