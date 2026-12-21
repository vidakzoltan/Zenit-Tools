<?php
declare(strict_types=1);

namespace ZenitTools\Session;

/** Native PHP sessions. The host owns the name, storage, scope and deadlines. */
final class SessionLifecycle
{
    /** Call after host configuration and before any response output. */
    public static function start(bool $https, bool $preserveCacheHeaders = false): bool
    {
        if (session_status() !== PHP_SESSION_NONE || headers_sent()) {
            return false;
        }
        $policy = [
            'session.use_strict_mode' => '1',
            'session.use_cookies' => '1',
            'session.use_only_cookies' => '1',
            'session.use_trans_sid' => '0',
            'session.cookie_httponly' => '1',
        ];
        if ($https) {
            $policy['session.cookie_secure'] = '1';
        }
        if (PHP_VERSION_ID >= 70300 && ini_get('session.cookie_samesite') === '') {
            $policy['session.cookie_samesite'] = 'Lax';
        }
        try {
            foreach ($policy as $name => $value) {
                if (ini_get($name) !== $value) {
                    ini_set($name, $value);
                    if (ini_get($name) !== $value) {
                        return false;
                    }
                }
            }
            return session_start($preserveCacheHeaders ? ['cache_limiter' => ''] : [])
                && session_status() === PHP_SESSION_ACTIVE;
        } catch (\Throwable $failure) {
            return false;
        }
    }

    /** Rotate before granting access. Retain the application's session data. */
    public static function rotate(): bool
    {
        if (session_status() !== PHP_SESSION_ACTIVE || headers_sent()) {
            return false;
        }
        try {
            $previous = session_id();
            return session_regenerate_id(true) && session_id() !== ''
                && session_id() !== $previous;
        } catch (\Throwable $failure) {
            return false;
        }
    }

    public static function validUntil(int $deadline, ?int $now = null): bool
    {
        return $deadline > 0 && ($now ?? time()) < $deadline;
    }

    /** Whole-session logout only. The caller expires its browser cookie separately. */
    public static function destroy(): bool
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            return false;
        }
        $_SESSION = [];
        try {
            return session_destroy() && session_status() === PHP_SESSION_NONE;
        } catch (\Throwable $failure) {
            return false;
        }
    }
}
