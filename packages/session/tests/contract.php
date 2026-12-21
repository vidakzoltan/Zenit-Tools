<?php
declare(strict_types=1);

use ZenitTools\Session\SessionLifecycle as Lifecycle;

require_once __DIR__ . '/../src/SessionLifecycle.php';

function checkSession(bool $ok, string $test): void
{
    if (!$ok) {
        throw new RuntimeException($test);
    }
}

$dir = sys_get_temp_dir() . '/session-test-' . bin2hex(random_bytes(8));
mkdir($dir, 0700);
try {
    session_save_path($dir);
    session_name('fixture');
    session_set_cookie_params(3600, '/test/');
    session_id(str_repeat('a', 32));
    checkSession(!Lifecycle::rotate() && !Lifecycle::destroy(), 'inactive');
    checkSession(Lifecycle::start(true, true), 'start');
    checkSession(session_id() !== str_repeat('a', 32), 'strict mode');
    checkSession(!Lifecycle::start(false), 'no second start');
    $cookie = session_get_cookie_params();
    checkSession($cookie['secure'] && $cookie['httponly'] && $cookie['lifetime'] === 3600
        && $cookie['path'] === '/test/' && session_name() === 'fixture', 'cookie scope');
    checkSession(session_cache_limiter() === '' && ini_get('session.use_only_cookies')
        && !ini_get('session.use_trans_sid'), 'transport');
    checkSession(PHP_VERSION_ID < 70300 || $cookie['samesite'] === 'Lax', 'SameSite');
    $_SESSION['fixture'] = 7;
    $before = session_id();
    checkSession(Lifecycle::rotate() && $before !== session_id()
        && $_SESSION['fixture'] === 7, 'rotation');
    $after = session_id();
    session_write_close();
    session_id($after);
    checkSession(Lifecycle::start(false) && $_SESSION['fixture'] === 7, 'resume');
    checkSession(Lifecycle::destroy() && $_SESSION === [], 'destroy');
    foreach ([$before, $after] as $id) {
        session_id($id);
        checkSession(Lifecycle::start(false) && session_id() !== $id && $_SESSION === [], 'no replay');
        Lifecycle::destroy();
    }
    checkSession(Lifecycle::validUntil(100, 99) && !Lifecycle::validUntil(100, 100)
        && !Lifecycle::validUntil(100, 101) && !Lifecycle::validUntil(0, -1), 'deadline');
} finally {
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_write_close();
    }
    foreach (glob($dir . '/sess_*') as $file) {
        unlink($file);
    }
    rmdir($dir);
}
echo "STD-005 lifecycle OK\n";
