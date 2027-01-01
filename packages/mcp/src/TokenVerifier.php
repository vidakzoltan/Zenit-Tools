<?php
/** Az alkalmazás hitelesítési szolgáltatójának szerződése. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

interface TokenVerifier
{
    /**
     * Authenticate with a trusted provider on each request. Verify the token,
     * revocation, validity window and current principal before returning a grant.
     * Return null on denial. Decoding unverified claims is never sufficient.
     */
    public function verify(#[\SensitiveParameter] string $token): ?AccessGrant;
}
