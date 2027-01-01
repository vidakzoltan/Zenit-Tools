<?php
/** A védett erőforrás minden kéréshez friss jogosultságot kér. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

use InvalidArgumentException;
use Throwable;
use UnexpectedValueException;

final readonly class OAuthResource
{
    public function __construct(
        private string $issuer,
        private string $audience,
        private TokenVerifier $verifier
    ) {
        if (trim($issuer) === '' || trim($audience) === '') {
            throw new InvalidArgumentException('Issuer and audience required');
        }
    }

    /** Map denial to HTTP 401 at the transport boundary. */
    public function authenticate(#[\SensitiveParameter] string $authorization): AccessGrant
    {
        if (preg_match('#^Bearer +([a-z0-9._+/~-]+=*)$#iD', $authorization, $match)) {
            try {
                $grant = $this->verifier->verify($match[1]);
                if ($grant !== null && $grant->issuer === $this->issuer
                    && $grant->audience === $this->audience && $grant->expiresAt > time()) {
                    return $grant;
                }
            } catch (Throwable) {
                // The provider owns diagnostics. Never propagate its exception or the token.
            }
        }
        throw new UnexpectedValueException('Invalid access token');
    }
}
