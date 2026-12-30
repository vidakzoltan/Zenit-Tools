# MCP tools and OAuth access / MCP-eszközök és OAuth-hozzáférés

**Status: candidate** · STD-012 · PHP 8.2+ · BSL-1.0

The proposed `zenit-tools/mcp` library dispatches a single JSON-RPC request
for a protected tool server. Its two profiles cover the 2025-03-26 handshake
and 2026-07-28 discovery. The application supplies a trusted token verifier,
tool definitions, argument checks, authorization rules and an approval store
for changes. PHP JSON is the only extension required. No network service,
framework, database or external package is required by the library.

A csomagjelölt a jogosultság alapján állítja össze az eszközlistát, és híváskor
újra ellenőrzi a hozzáférést. A módosító eszköz külön, egyszer felhasználható
jóváhagyást igényel. A hitelesítést és a jóváhagyás tartós kezelését a fogadó
alkalmazás adja. Az előnézet és az adatváltozás két külön művelet.

[Contract and integration / Szerződés és beépítés](../../docs/standards/STD-012/README.md)
· [Synthetic examples / Fiktív példák](tests/contract.php)
· [License / Licenc](../../LICENSE)

Run from the repository root with `php -n packages/mcp/tests/contract.php`.
The review version is `0.1.0-rc.1`. Distribution requires a separate approval.
