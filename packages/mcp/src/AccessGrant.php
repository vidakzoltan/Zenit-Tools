<?php
/** Ellenőrzött identitás és a megadott erőforrásra érvényes hatókörök. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

use InvalidArgumentException;

final readonly class AccessGrant
{
    /** @param list<string> $scopes */
    public function __construct(
        public string $issuer,
        public string $audience,
        public string $subject,
        public int $expiresAt,
        public array $scopes
    ) {
        if (trim($issuer) === '' || trim($audience) === '' || trim($subject) === ''
            || !self::validScopes($scopes)) {
            throw new InvalidArgumentException('Invalid access grant');
        }
    }

    /** OAuth scope tokens are case sensitive and contain no spaces, quotes or backslashes. */
    public static function validScopes(array $scopes): bool
    {
        if (!array_is_list($scopes)) return false;
        foreach ($scopes as $scope) {
            if (!is_string($scope) || !preg_match('/^[\x21\x23-\x5B\x5D-\x7E]+$/D', $scope)) {
                return false;
            }
        }
        return true;
    }

    public function allows(array $required): bool
    {
        if (!$required || $this->expiresAt <= time()) return false;
        foreach ($required as $scope) {
            if (!in_array($scope, $this->scopes, true)) return false;
        }
        return true;
    }
}
