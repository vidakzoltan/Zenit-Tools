<?php
declare(strict_types=1);

namespace ZenitTools\Security;

use InvalidArgumentException;

final class CsrfTokens
{
    public static function issue(array &$session, string $key = 'csrf_token'): string
    {
        self::checkKey($key);
        if (!self::validToken($session[$key] ?? null)) {
            $session[$key] = bin2hex(random_bytes(32));
        }
        return $session[$key];
    }

    public static function verify(array $session, mixed $submitted, string $key = 'csrf_token'): bool
    {
        self::checkKey($key);
        $expected = $session[$key] ?? null;
        return self::validToken($expected) && self::validToken($submitted)
            && hash_equals($expected, $submitted);
    }

    public static function rotate(array &$session, string $key = 'csrf_token'): string
    {
        self::checkKey($key);
        $session[$key] = bin2hex(random_bytes(32));
        return $session[$key];
    }

    private static function checkKey(string $key): void
    {
        if (preg_match('/^[A-Za-z_][A-Za-z_0-9]{0,63}$/D', $key) !== 1) {
            throw new InvalidArgumentException('Invalid CSRF storage key.');
        }
    }

    private static function validToken(mixed $value): bool
    {
        return is_string($value) && preg_match('/^[a-f0-9]{64}$/D', $value) === 1;
    }
}
