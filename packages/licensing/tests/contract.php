<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/Entitlement.php';
require_once __DIR__ . '/../src/EntitlementProvider.php';
require_once __DIR__ . '/../src/LicenseGate.php';

use ZenitTools\Licensing\Entitlement;
use ZenitTools\Licensing\EntitlementProvider;
use ZenitTools\Licensing\LicenseGate;

function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

$today = new DateTimeImmutable('2026-12-09', new DateTimeZone('UTC'));
$make = static fn(string $app, string $user, array $features, string $start = '2026-12-01', string $end = '2026-12-09', bool $revoked = false, bool $reserved = true): Entitlement =>
    new Entitlement($app, $user, 'BASIC', $start, $end, $revoked, $reserved, $features);

// Two independent consumers use different trusted providers and opaque proofs.
$inventory = new class implements EntitlementProvider {
    public ?Entitlement $current = null;
    public int $calls = 0;
    public function findCurrent(string $application, string $subject, string $sessionProof): ?Entitlement
    {
        $this->calls++;
        return $sessionProof === 'inventory-proof' ? $this->current : null;
    }
};
$ledger = new class implements EntitlementProvider {
    public ?Entitlement $current = null;
    public function findCurrent(string $application, string $subject, string $sessionProof): ?Entitlement
    {
        return $sessionProof === 'ledger-proof' ? $this->current : null;
    }
};
$inventory->current = $make('INV', 'alice', ['catalogue', 'export']);
$ledger->current = $make('LED', 'bob', ['balances']);
$allows = static fn(EntitlementProvider $provider, string $app, string $user, string $proof, string $feature): bool =>
    LicenseGate::allows($provider, $app, $user, $proof, $feature, $today);

check($allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Valid feature on expiry day');
check($allows($ledger, 'LED', 'bob', 'ledger-proof', 'balances'), 'Independent consumer');
check(!$allows($inventory, 'INV', 'alice', 'ledger-proof', 'export'), 'Proof cannot cross providers');
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'balances'), 'Feature cannot cross providers');
check(!$allows($inventory, 'LED', 'alice', 'inventory-proof', 'export'), 'Application isolation');
check(!$allows($inventory, 'INV', 'bob', 'inventory-proof', 'export'), 'Subject isolation');
check(!$allows($inventory, 'INV', 'alice', '', 'export'), 'Empty proof denied');
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', ''), 'Empty feature denied');

$inventory->current = $make('INV', 'alice', ['export'], revoked: true);
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Revocation read afresh');
check($inventory->calls === 6, 'Provider is called on each complete request');
$inventory->current = $make('INV', 'alice', ['export'], reserved: false);
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Inactive reservation denied');
$inventory->current = $make('INV', 'alice', ['export'], start: '2026-12-10', end: '2026-12-30');
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Future activation denied');
$inventory->current = $make('INV', 'alice', ['export'], end: '2026-12-08');
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Expired grant denied');
$inventory->current = $make('LED', 'alice', ['export']);
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Mismatched provider application denied');
$inventory->current = $make('INV', 'bob', ['export']);
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Mismatched provider subject denied');
$inventory->current = null;
check(!$allows($inventory, 'INV', 'alice', 'inventory-proof', 'export'), 'Missing grant denied');

$failing = new class implements EntitlementProvider {
    public function findCurrent(string $application, string $subject, string $sessionProof): ?Entitlement
    {
        throw new RuntimeException('Sensitive provider failure');
    }
};
check(!$allows($failing, 'INV', 'alice', 'inventory-proof', 'export'), 'Provider failure denied');

foreach ([['2026-02-30', '2026-12-09'], ['2026-12-01', '2026-13-01']] as [$start, $end]) {
    try {
        $make('INV', 'alice', ['export'], $start, $end);
        throw new RuntimeException('Malformed date accepted');
    } catch (InvalidArgumentException) {
        // A provider cannot turn malformed dates into an allowance.
    }
}

echo "licensing contract OK\n";
