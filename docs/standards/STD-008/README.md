# STD-008 — Licensing / Licenckezelés (candidate v0.1)

`packages/licensing` contains a dependency-free PHP 8.2+ entitlement gate. It
can be loaded with Composer's PSR-4 autoloader or with three direct `require`
statements. This is candidate source, not a released package or an effective
license grant for this repository.

## Contract

An application supplies its own trusted `EntitlementProvider`, application ID,
subject ID, server-side session proof, feature ID and a `DateTimeImmutable` in
its business time zone. The provider verifies the current authenticated account,
the exact application and selected reservation against the authoritative source
on **every protected request**. It resolves feature IDs from trusted server-side
policy. A session flag, browser-supplied feature list, or stale cached grant is
not an authoritative source. Providers must atomically own activation, seat
acquisition, renewal and release; this package does not implement storage writes.

`findCurrent(application, subject, sessionProof): ?Entitlement` returns a
snapshot containing the same application and subject, package identifier,
activation and expiry days (`YYYY-MM-DD`), revocation and live-reservation
flags, and a list of allowed feature IDs. A missing, ambiguous or unavailable
record returns `null` or throws. Never log or render the session proof.

`LicenseGate::allows(provider, application, subject, sessionProof, feature,
today): bool` grants access only for an exact matching app and subject, active
reservation, unrevoked license, activated date not after today, expiry date not
before today, and an exact feature match. Dates are inclusive. Empty input,
provider failures and missing licenses fail closed. The gate does not cache,
log, redirect or choose HTTP responses. The caller still enforces authentication
and route permissions. The provider must verify the live reservation and token;
the `reservationActive` flag alone is insufficient proof.

No database table, account, endpoint, customer data, product key, token format,
package hierarchy, seat timeout, price or offline rule is specified here.
These are private provider configuration or application-owned product rules.
This runtime licensing standard is independent of the **source-code license**
for Zenit-Tools, which has not been approved.

## Magyarul

Az STD-008 közös, alkalmazásfüggetlen licencjog-ellenőrzést ad. A védett kérés
hitelesített felhasználóját, az alkalmazást és az aktuális foglalást az adott
alkalmazás szolgáltatóadaptere ellenőrzi a hiteles forrásból. A közös kapu
ezután az aktiválás, lejárat, visszavonás, foglalás és funkciójog együttes
feltételeit vizsgálja. Bármely hiba vagy hiányzó adat tiltást eredményez.

A központi adatbázis-kapcsolat, kulcsok, tokenek, fiók- és vállalati scope,
üzleti csomagok és a meglévő CLM kezelőfelület az alkalmazási vagy privát
szolgáltatói rétegben maradnak. Más alkalmazás ugyanazt a publikus magot saját
adapterrel használhatja, akár Zenit-infrastruktúra nélkül. Az aktiválás,
foglalás, heartbeat és felszabadítás konkrét SQL- és tranzakciós paritása
külön integrációs PR-ekben, az érintett alkalmazások tesztjeivel ellenőrizendő.

Run `php packages/licensing/tests/contract.php` for two independent synthetic
consumers and failure/isolation cases. A candidate may be evaluated from a
pinned commit with a verified source hash; release and real consumer integration
require separate approval and tests.
