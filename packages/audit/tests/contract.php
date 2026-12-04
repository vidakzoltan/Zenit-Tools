<?php
declare(strict_types=1);

foreach (['ReceiptIdentity', 'ReceiptLedger', 'PdoReceiptLedger', 'MutationReceipts'] as $name) {
    require_once __DIR__ . '/../src/' . $name . '.php';
}

use ZenitTools\Audit\MutationReceipts;
use ZenitTools\Audit\PdoReceiptLedger;
use ZenitTools\Audit\ReceiptIdentity;

function check(bool $valid, string $message): void
{
    if (!$valid) {
        throw new RuntimeException($message);
    }
}

if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    throw new RuntimeException('The contract test needs pdo_sqlite (the distributed package does not).');
}

check(ReceiptIdentity::fingerprint('create', ['b' => 2, 'a' => [3, 4]])
    === ReceiptIdentity::fingerprint('create', ['a' => [3, 4], 'b' => 2]), 'Associative canonicalization');
check(ReceiptIdentity::fingerprint('create', ['a' => [3, 4]])
    !== ReceiptIdentity::fingerprint('create', ['a' => [4, 3]]), 'List order');

// Consumer A uses its own named columns and an inventory business table.
$inventory = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$inventory->exec('CREATE TABLE receipts_a (request_id TEXT PRIMARY KEY, digest TEXT NOT NULL, result_json TEXT NULL)');
$inventory->exec('CREATE TABLE assets (code TEXT PRIMARY KEY)');
$ledgerA = new PdoReceiptLedger($inventory, 'receipts_a', 'request_id', 'digest', 'result_json', 'sqlite');
$digestA = ReceiptIdentity::fingerprint('add', ['code' => 'sample']);
$workA = static function (PDO $pdo): array {
    $pdo->exec("INSERT INTO assets (code) VALUES ('sample')");
    return ['code' => 'sample'];
};
$first = MutationReceipts::apply($inventory, $ledgerA, 'inventory:0001', $digestA, $workA);
check($first === ['replayed' => false, 'result' => ['code' => 'sample']], 'First mutation');
$second = MutationReceipts::apply($inventory, $ledgerA, 'inventory:0001', $digestA, $workA);
check($second === ['replayed' => true, 'result' => ['code' => 'sample']], 'Replay returns stored result');
check((int) $inventory->query('SELECT COUNT(*) FROM assets')->fetchColumn() === 1, 'No duplicate business mutation');
try {
    MutationReceipts::apply($inventory, $ledgerA, 'inventory:0001', ReceiptIdentity::fingerprint('add', ['code' => 'different']), $workA);
    throw new RuntimeException('Expected digest conflict');
} catch (RuntimeException $expected) {
    check(str_contains($expected->getMessage(), 'different payload'), 'Conflicting id rejected');
}

// Consumer B has a different ledger schema and proves rollback includes the reservation.
$journal = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$journal->exec('CREATE TABLE ledger_b (rid TEXT PRIMARY KEY, hash_value TEXT NOT NULL, receipt TEXT NULL)');
$journal->exec('CREATE TABLE events (id INTEGER PRIMARY KEY, event TEXT NOT NULL)');
$ledgerB = new PdoReceiptLedger($journal, 'ledger_b', 'rid', 'hash_value', 'receipt', 'sqlite');
$digestB = ReceiptIdentity::fingerprint('append', ['event' => 'first']);
try {
    MutationReceipts::apply($journal, $ledgerA, 'journal:wrong', $digestB, static fn (): array => []);
    throw new RuntimeException('Expected cross-connection rejection');
} catch (LogicException $expected) {
    check(str_contains($expected->getMessage(), 'same connection'), 'Different connections rejected');
}
try {
    MutationReceipts::apply($journal, $ledgerB, 'journal:0001', $digestB, static function (PDO $pdo): array {
        $pdo->exec("INSERT INTO events (event) VALUES ('first')");
        throw new RuntimeException('Write failed');
    });
    throw new RuntimeException('Expected write failure');
} catch (RuntimeException $expected) {
    check($expected->getMessage() === 'Write failed', 'Original error propagated');
}
check((int) $journal->query('SELECT COUNT(*) FROM events')->fetchColumn() === 0, 'Business rollback');
check((int) $journal->query('SELECT COUNT(*) FROM ledger_b')->fetchColumn() === 0, 'Receipt rollback');
$success = MutationReceipts::apply($journal, $ledgerB, 'journal:0001', $digestB, static function (PDO $pdo): array {
    $pdo->exec("INSERT INTO events (event) VALUES ('first')");
    return ['eventId' => (int) $pdo->lastInsertId()];
});
check($success['result']['eventId'] === 1, 'Subsequent successful retry');
$journal->exec("INSERT INTO ledger_b (rid,hash_value) VALUES ('journal:0002','" . $digestB . "')");
try {
    MutationReceipts::apply($journal, $ledgerB, 'journal:0002', $digestB, static fn (): array => ['shouldNotRun' => true]);
    throw new RuntimeException('Expected unfinished receipt rejection');
} catch (RuntimeException $expected) {
    check(str_contains($expected->getMessage(), 'unknown result'), 'Unfinished receipt fails closed');
}

echo "audit receipt contract OK\n";
