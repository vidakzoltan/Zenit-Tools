# STD-012 · MCP tools and OAuth / MCP-eszközök és OAuth

Candidate contract v0.1 · PHP 8.2+ · [Source](../../../packages/mcp/src/) · [Tests](../../../packages/mcp/tests/contract.php)

## Integration

Use the PSR-4 namespace `ZenitTools\Mcp`. Each `ToolServer` has one fixed
protocol profile, one OAuth resource and an immutable registry. Select the
profile in trusted server configuration. The example uses an application
implementation of `TokenVerifier` and an application policy callback.

```php
use ZenitTools\Mcp\{OAuthResource, Protocol, Tool, ToolServer};

$inspect = new Tool(
    'inspect', 'Preview a tag',
    ['type' => 'object', 'properties' => ['tag' => ['type' => 'string']],
        'required' => ['tag'], 'additionalProperties' => false],
    ['tags:read'], $canInspect,
    static fn(stdClass $args): bool => array_keys((array) $args) === ['tag']
        && is_string($args->tag) && $args->tag !== '',
    static fn($grant, stdClass $args): string => 'Preview ' . $args->tag,
    readOnly: true
);
$resource = new OAuthResource($issuer, $audience, $verifier);
$server = new ToolServer('gallery', '1', Protocol::Modern, $resource, [$inspect]);
$response = $server->handle($json, $authorizationHeader);
```

| Step | Contract |
| --- | --- |
| Identity | Supply one Bearer header. The verifier authenticates the token, checks current identity, validity and revocation, then returns an `AccessGrant` or `null`. Include tenant and client binding in the trusted principal where needed. The resource checks the exact issuer, audience and expiry in Unix seconds on every request. |
| Discovery | `Protocol::Legacy` implements `initialize` for the [2025-03-26 profile](https://modelcontextprotocol.io/specification/2025-03-26/basic/lifecycle). `Protocol::Modern` implements [server/discover](https://modelcontextprotocol.io/specification/2026-07-28/server/discover), per-request [metadata](https://modelcontextprotocol.io/specification/2026-07-28/basic#meta) and complete results. Modern requests carry version and client capabilities. Optional client information confers no rights. |
| Dispatch | Both profiles provide `ping`, `tools/list` and `tools/call`. One JSON object, at most 512 KiB, decoding depth 64, integer or string ID. Notifications return `null` without executing tools. Results are UTF-8 text. The complete visible list is sorted by tool name. Pagination, streaming, batches and client callbacks are outside this subset. |
| Access | Require at least one case-sensitive scope per tool. Listing and invocation both check all required scopes and live application policy. Unavailable tools and unknown names return the same JSON-RPC error. Explicitly deny access on provider errors. |
| Arguments | Provide a valid JSON Schema object and a side-effect-free validator that checks the full argument object, including unknown properties, ranges and types. Only a boolean `true` accepts it. The library advertises the schema and delegates validation to the supplied callback. Use strings for exact decimals and large identifiers. |
| Changes | Register a read-only preview separately. For a changing tool, pass `readOnly: false` and an `ApprovalStore`. The store must atomically consume a fresh, human-approved preview bound to issuer, audience, subject, tool, input and current record revision. Bind the input to the PHP JSON encoding of the decoded object with `JSON_PRESERVE_ZERO_FRACTION`, keeping property order. An input field cannot grant approval. |
| Completion | The handler owns the final state and authorization check in its transaction, audit, idempotency and recovery. If execution fails after approval consumption, reconcile the receipt before any retry. The server never retries. Return only client-safe text. |

The HTTP adapter handles media types, request size, origin, rate limits, protocol
headers, legacy session sequencing and response encoding. Map authentication
failure (`UnexpectedValueException`) to HTTP 401 and `ScopeRequired` to HTTP
403 with a challenge for the required scopes. Map malformed modern metadata to
HTTP 400. Keep OAuth discovery, PKCE, token exchange and key material in the
provider. Do not log authorization headers or blindly forward error messages.
See [authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
and the [tool error contract](https://modelcontextprotocol.io/specification/2026-07-28/server/tools#error-handling).
A JSON-RPC error denotes a protocol failure. A tool result with `isError`
denotes invalid input, missing approval or execution failure.

## Magyar használati feltételek

A kiszolgáló egyetlen üzenetet fogad. A 2025-03-26-os változat a kezdeti
kézfogást, a 2026-07-28-as a kérésenként megadott protokollverziót és
képességeket használja. A két változat külön példányban fut. Az üzenetben
közölt kliensnév nem ad jogosultságot.

1. Az alkalmazás hitelesítési szolgáltatója minden kérésnél ellenőrzi a tokent,
   a visszavonást és az aktuális felhasználót. Az erőforrás ellenőrzi a kibocsátót,
   a címzettet és a lejáratot. A HTTP-válaszokat az alkalmazás állítja össze.
2. Az eszközlista és a közvetlen hívás is ellenőrzi az összes szükséges
   hatókört és az alkalmazás saját szabályait. A bemeneti séma mellé kötelező
   a mezőket és az értékeket ellenőrző függvény.
3. Az előnézet csak olvas. Az adatváltozáshoz a fogadó alkalmazás egyszer,
   egyetlen műveletben érvényesíti és használja fel az emberi jóváhagyást.
   Ellenőrzi a személyt, a célrendszert, az eszközt, a pontos bemenetet, a
   lejáratot és a rekord állapotát. A módosításkor az állapotot ismét vizsgálja.
4. A tranzakció, a nyugta és a napló az alkalmazás felelőssége. Bizonytalan
   eredmény után előbb a nyugtát kell egyeztetni. A módosítást a csomag
   automatikusan nem ismétli meg.

A próbák két fiktív szolgáltatást használnak. A forrásjelölt önálló kiadásáról
és az alkalmazások átállításáról külön döntés szükséges. A kipróbáláshoz külön
példányt használjon. Visszaálláskor a korábbi útválasztót használja, a nyugtákat
és a jóváhagyások állapotát őrizze meg.
