<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/ConnectionFactory.php';
require_once __DIR__ . '/../src/ParameterBindings.php';
require_once __DIR__ . '/../src/PreparedExecution.php';
require_once __DIR__ . '/../src/Queries.php';
require_once __DIR__ . '/../src/Transactions.php';

use ZenitTools\Database\ConnectionFactory;
use ZenitTools\Database\ParameterBindings;
use ZenitTools\Database\Queries;
use ZenitTools\Database\Transactions;

function check(bool $ok, string $message): void
{
    if (!$ok) {
        throw new RuntimeException($message);
    }
}

function rejects(callable $fn, string $message): void
{
    try {
        $fn();
    } catch (InvalidArgumentException|LogicException $expected) {
        return;
    }
    throw new RuntimeException($message);
}

check(ConnectionFactory::mysqlDsn(['host' => '127.0.0.1', 'name' => 'inventory'])
    === 'mysql:host=127.0.0.1;port=3306;dbname=inventory;charset=utf8mb4', 'MySQL DSN');
rejects(fn () => ConnectionFactory::mysqlDsn(['host' => 'local;dbname=other', 'name' => 'inventory']), 'DSN injection');
rejects(fn () => ConnectionFactory::mysqlDsn(['host' => 'localhost', 'name' => 'inventory', 'port' => 65536]), 'Port range');
check(ParameterBindings::normalize(['id' => 1]) === [':id' => 1], 'Named binding');
check(ParameterBindings::normalize([9 => 'a', 13 => 'b']) === ['a', 'b'], 'Positional binding');
rejects(fn () => ParameterBindings::normalize(['x' => 1, ':x' => 2]), 'Duplicate binding');
rejects(fn () => ParameterBindings::normalize(['x' => 1, 0 => 2]), 'Mixed binding');

if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    throw new RuntimeException('The contract test needs pdo_sqlite (the distributed package does not).');
}

// Consumer A: a small inventory with named parameters and a transactional write.
$inventory = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$inventory->exec('CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT NOT NULL)');
$queries = new Queries($inventory);
$id = Transactions::run($inventory, function () use ($queries): int {
    check($queries->affected('INSERT INTO items (label) VALUES (:label)', ['label' => 'sample']) === 1, 'Insert');
    return 1;
});
check($queries->one('SELECT label FROM items WHERE id = :id', [':id' => $id]) === ['label' => 'sample'], 'Inventory read');

// Consumer B: an unrelated ledger using positional binds and rollback.
$ledger = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$ledger->exec('CREATE TABLE events (id INTEGER PRIMARY KEY, type TEXT NOT NULL)');
$events = new Queries($ledger);
try {
    Transactions::run($ledger, function () use ($events): void {
        $events->affected('INSERT INTO events (type) VALUES (?)', ['temporary']);
        throw new RuntimeException('Reject entry');
    });
    throw new RuntimeException('Expected callback failure');
} catch (RuntimeException $expected) {
    check($expected->getMessage() === 'Reject entry', 'Original error');
}
check($events->all('SELECT * FROM events') === [], 'Rollback');
$literalRow = $events->one("SELECT ':literal' AS value, ? AS id", [8]);
check(is_array($literalRow) && $literalRow['value'] === ':literal' && (int) $literalRow['id'] === 8, 'SQL literals');

// Silent drivers signal a failed COMMIT with false. A deferred constraint
// reproduces this without an unavailable server or a timing dependency.
$silent = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_SILENT]);
$silent->exec('PRAGMA foreign_keys=ON');
$silent->exec('CREATE TABLE parent (id INTEGER PRIMARY KEY)');
$silent->exec('CREATE TABLE child (parent_id INTEGER REFERENCES parent(id) DEFERRABLE INITIALLY DEFERRED)');
try {
    Transactions::run($silent, function (PDO $db): string {
        check($db->exec('INSERT INTO child VALUES (42)') === 1, 'Deferred write');
        return 'uncommitted';
    });
    throw new LogicException('A failed commit returned the callback result');
} catch (RuntimeException $error) {
    check($error->getMessage() === 'PDO_COMMIT_FAILED', 'Silent commit failure');
}
check(!$silent->inTransaction(), 'Failed commit left an open transaction');
check((int) $silent->query('SELECT COUNT(*) FROM child')->fetchColumn() === 0, 'Failed commit leaked a row');
check(Transactions::run($silent, fn () => 17) === 17, 'Connection reusable after failed commit');

$unavailable = new class('sqlite::memory:') extends PDO {
    public function beginTransaction(): bool { return false; }
};
try {
    Transactions::run($unavailable, function (): void {
        throw new LogicException('Work started after a failed begin');
    });
    throw new LogicException('Failed begin went unnoticed');
} catch (RuntimeException $error) {
    check($error->getMessage() === 'PDO_BEGIN_FAILED', 'Silent begin failure');
}

$broken = new class('sqlite::memory:') extends PDO {
    public function rollBack(): bool { return false; }
};
$original = new DomainException('Rejected');
try {
    Transactions::run($broken, fn () => throw $original);
    throw new LogicException('Failed rollback went unnoticed');
} catch (RuntimeException $error) {
    check($error->getMessage() === 'PDO_ROLLBACK_FAILED' && $error->getPrevious() === $original,
        'Rollback failure must preserve the cause');
}
unset($broken);

$ledger->beginTransaction();
rejects(fn () => Transactions::run($ledger, fn () => 1), 'Nested transaction');
check($ledger->inTransaction(), 'The caller still owns its transaction');
$ledger->rollBack();

echo "database contract OK\n";
