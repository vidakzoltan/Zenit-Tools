<?php
declare(strict_types=1);

namespace ZenitTools\Authentication;

/** Accept only a trusted adapter's current, verified identity. */
final class Authentication
{
    /** @return array{issuer:string,subject:string,expiresAt:int}|null */
    public static function authenticate(string $expectedIssuer, callable $verify, ?int $now = null): ?array
    {
        if (!self::identifier($expectedIssuer)) {
            return null;
        }
        try {
            $result = $verify();
        } catch (\Throwable $failure) {
            return null;
        }
        if (!is_array($result)
            || ($result['active'] ?? null) !== true
            || ($result['issuer'] ?? null) !== $expectedIssuer
            || !self::identifier($result['subject'] ?? null)
            || !is_int($result['expiresAt'] ?? null)
            || $result['expiresAt'] <= ($now ?? time())) {
            return null;
        }

        return [
            'issuer' => $expectedIssuer,
            'subject' => $result['subject'],
            'expiresAt' => $result['expiresAt'],
        ];
    }

    private static function identifier($value): bool
    {
        return is_string($value) && $value !== '' && trim($value) === $value
            && preg_match('/[\x00-\x1F\x7F]/', $value) === 0;
    }

    /** The caller must clear local access even when remote revocation fails. */
    public static function logout(callable $revoke): bool
    {
        try {
            return $revoke() === true;
        } catch (\Throwable $failure) {
            return false;
        }
    }
}
