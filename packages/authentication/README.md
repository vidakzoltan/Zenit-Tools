# Authentication

**Status: experimental.**

[STD-004 · Authentication and SSO / Hitelesítés és SSO](../../docs/standards/STD-004/README.md)

Version `0.1.0-rc.1` requires PHP 7.1 or later and has no external package
dependencies. A trusted provider checks credentials or SSO proof. Call
`Authentication::authenticate` with that provider's verifier and the expected
issuer. End local access even when remote revocation fails.

A szolgáltató ellenőrzi a belépési adatokat vagy az SSO-bizonyítékot.
A közös osztály ellenőrzi az átadott identitást. A helyi munkamenet
megszüntetése az alkalmazás feladata.

[Manifest / Jegyzék](../../review/authentication/manifest.tsv) · [SHA-256](../../review/authentication/manifest.sha256) · [CycloneDX](../../review/authentication/bom.json)
