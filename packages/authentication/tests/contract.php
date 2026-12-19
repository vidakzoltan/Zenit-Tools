<?php
declare(strict_types=1);

use ZenitTools\Authentication\Authentication;

require_once __DIR__ . '/../src/Authentication.php';

function check(bool $ok, string $case): void
{
    if (!$ok) {
        throw new RuntimeException($case);
    }
}

$identity = ['issuer' => 'example', 'subject' => '0', 'expiresAt' => 101];
$record = $identity + ['active' => true, 'token' => 'fixture', 'role' => 'admin'];
$verify = function () use (&$record) { return $record; };
check(Authentication::authenticate('example', $verify, 100) === $identity, 'allowlist');
check(Authentication::authenticate('Example', $verify, 100) === null, 'issuer mismatch');
check(Authentication::authenticate('example', $verify, 101) === null, 'expiry boundary');
check(Authentication::authenticate('example', $verify) === null, 'default clock');

foreach (['active', 'subject', 'issuer', 'expiresAt'] as $field) {
    $missing = $record;
    unset($missing[$field]);
    check(Authentication::authenticate('example', function () use ($missing) {
        return $missing;
    }, 100) === null, 'missing ' . $field);
}
foreach ([false, null, 'invalid', [], ['active' => false], ['active' => 1],
    ['subject' => 0], ['subject' => ''], ['subject' => ' a'], ['subject' => "a\0b"],
    ['expiresAt' => '101'], ['expiresAt' => 101.5]] as $bad) {
    $candidate = is_array($bad) && $bad !== [] ? $bad + $record : $bad;
    check(Authentication::authenticate('example', function () use ($candidate) {
        return $candidate;
    }, 100) === null, 'invalid response');
}
$calls = 0;
check(Authentication::authenticate('', function () use (&$calls) {
    ++$calls;
}, 100) === null && $calls === 0, 'invalid configuration');
$failure = function () { throw new RuntimeException('fixture'); };
check(Authentication::authenticate('example', $failure) === null, 'verification failure');
check(!Authentication::logout($failure), 'revocation failure');
check(!Authentication::logout(function () { return 1; }), 'ambiguous revocation');
check(Authentication::logout(function () use (&$record) {
    $record['active'] = false;
    return true;
}), 'revocation');
check(Authentication::authenticate('example', $verify, 100) === null, 'revoked');
echo "STD-004 authentication contract OK\n";
