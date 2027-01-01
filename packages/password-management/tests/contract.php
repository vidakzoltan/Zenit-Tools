<?php
/** Independent, in-memory consumers. No credentials, storage, clock or message transport are required. */
declare(strict_types=1);

use ZenitTools\PasswordManagement\PasswordManagement as Passwords;

require_once __DIR__.'/../src/PasswordManagement.php';

function check(bool $ok, string $test): void
{
    if (!$ok) throw new LogicException($test);
}

function rejected(Closure $operation): void
{
    try { $operation(); } catch (DomainException) { return; }
    throw new LogicException('Expected rejection');
}

function pending(string $purpose, string $digest): array
{
    return ['purpose'=>$purpose, 'audience'=>'alpha', 'digest'=>$digest,
        'remainingSeconds'=>5, 'hasPassword'=>$purpose !== Passwords::INVITATION,
        'verifiedAddress'=>$purpose === Passwords::RESET, 'invitationAllowed'=>$purpose === Passwords::INVITATION];
}

// Consumer A stores a credential and revokes existing sessions atomically.
$policy = new Passwords(10);
$secret = str_repeat('Ő', 10);
$storage = ['hash'=>null, 'sessions'=>2];
$save = static function (#[SensitiveParameter] string $hash) use (&$storage): bool {
    $storage = ['hash'=>$hash, 'sessions'=>0];
    return true;
};
$allow = static fn(string $value): bool => false;
foreach (['', str_repeat(' ', 10), str_repeat('ő', 9), str_repeat('ő', 37),
          "alpha\0bravo", "alpha\nbravo", "alpha\rbravo", "alpha\xFFbravo"] as $bad) {
    rejected(fn() => $policy->replace(null, $bad, $bad, $allow, $save));
}
rejected(fn() => (new Passwords())->replace(null, $secret, $secret, $allow, $save));
rejected(fn() => $policy->replace(null, $secret, 'other', $allow, $save));
rejected(fn() => $policy->replace(null, $secret, $secret, fn() => true, $save));
rejected(fn() => $policy->replace(null, $secret, $secret, fn() => null, $save));
check($storage === ['hash'=>null, 'sessions'=>2], 'Rejected input must not reach storage');
$policy->replace(null, $secret, $secret, $allow, $save);
$before = $storage['hash'];
check($storage['sessions'] === 0 && Passwords::verify($secret, $before), 'Save and revoke');
check(!Passwords::verify($secret.'x', $before) && !Passwords::verify('', $before), 'Current credential');
check(!Passwords::verify($secret."\0", $before) && !Passwords::verify($secret, ''), 'Malformed credential');
rejected(fn() => $policy->replace($before, $secret, $secret, $allow, $save));
$max = str_repeat('ö', 36);
$policy->replace($before, $max, $max, $allow, $save);
check(Passwords::verify($max, $storage['hash']) && !Passwords::verify($secret, $storage['hash']), 'Rotation');
check(!Passwords::verify($max.'x', password_hash($max, PASSWORD_BCRYPT)), 'No silent truncation');
check(Passwords::verify('old', password_hash('old', PASSWORD_DEFAULT)), 'No retroactive minimum');
rejected(fn() => $policy->replace(null, $secret, $secret, $allow, fn() => false));
try { new Passwords(0); throw new LogicException('Invalid minimum'); } catch (InvalidArgumentException) {}

// Consumer B atomically compares and removes a link in its own store.
foreach ([Passwords::INVITATION, Passwords::ADDRESS, Passwords::RESET] as $purpose) {
    $token = Passwords::issueToken();
    $digest = Passwords::digest($token);
    check(strlen($token) === 64 && $token !== $digest && $token !== Passwords::issueToken(), 'Fresh token');
    check(Passwords::lifetimeMinutes($purpose) === ($purpose === Passwords::RESET ? 30 : 1440), 'Lifetime');
    $locked = pending($purpose, $digest);
    $active = $digest;
    $claim = static function (string $expected) use (&$active): bool {
        if ($expected !== $active) return false;
        $active = null;
        return true;
    };
    $invalid = [['purpose'=>'other'], ['audience'=>'beta'], ['remainingSeconds'=>0], ['remainingSeconds'=>-1],
        ['remainingSeconds'=>'5'], ['remainingSeconds'=>86401], ['digest'=>str_repeat('x', 64)], ['hasPassword'=>!$locked['hasPassword']]];
    if ($purpose === Passwords::RESET) $invalid[] = ['verifiedAddress'=>false];
    if ($purpose === Passwords::INVITATION) $invalid[] = ['invitationAllowed'=>1];
    foreach ($invalid as $changes) {
        rejected(fn() => Passwords::consume($purpose, 'alpha', $token, $changes + $locked, $claim));
    }
    rejected(fn() => Passwords::consume($purpose, 'alpha', $token, [], $claim));
    rejected(fn() => Passwords::consume($purpose, 'alpha', $digest, $locked, $claim));
    rejected(fn() => Passwords::consume($purpose, 'alpha', $token, $locked, fn() => 1));
    check($active === $digest, 'An invalid request cannot consume the link');
    Passwords::consume($purpose, 'alpha', $token, $locked, $claim);
    check($active === null, 'Exactly one claim');
    rejected(fn() => Passwords::consume($purpose, 'alpha', $token, $locked, $claim));
}
rejected(fn() => Passwords::lifetimeMinutes('other'));
rejected(fn() => Passwords::digest('invalid'));
rejected(fn() => Passwords::digest(str_repeat('A', 64)));
echo "STD-033 password and link contracts passed\n";
