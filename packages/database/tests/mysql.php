<?php
declare(strict_types=1);

// Opt-in contract for a disposable MySQL fixture on the local loopback interface.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
foreach (['ConnectionFactory', 'ParameterBindings', 'PreparedExecution', 'Queries', 'Transactions'] as $class) {
    require_once __DIR__ . '/../src/' . $class . '.php';
}

use ZenitTools\Database\ConnectionFactory;
use ZenitTools\Database\Queries;
use ZenitTools\Database\Transactions;

function expect(bool $condition, string $test): void
{
    if (!$condition) {
        throw new RuntimeException($test);
    }
}

$port = filter_var(getenv('STD002_TEST_PORT'), FILTER_VALIDATE_INT);
$password = getenv('STD002_TEST_PASSWORD');
if (!$port || $port < 1024 || $port > 65535 || $port === 3306 || !$password) {
    fwrite(STDERR, "A disposable MySQL fixture and an explicit test port are required.\n");
    exit(2);
}
set_error_handler(static function (int $level, string $message): never {
    throw new ErrorException($message, 0, $level);
}, E_DEPRECATED);
$target = ['host' => '127.0.0.1', 'port' => $port, 'name' => 'zt_std002_fixture'];
$pdo = ConnectionFactory::connect($target, 'zt_fixture', $password);
unset($password);
restore_error_handler();
expect(!$pdo->getAttribute(PDO::ATTR_EMULATE_PREPARES), 'Native prepares');
expect($pdo->getAttribute(PDO::ATTR_ERRMODE) === PDO::ERRMODE_EXCEPTION, 'Exception mode');
expect($pdo->query('SELECT 1 AS marker')->fetch() === ['marker' => 1], 'Associative fetch');
expect($pdo->query('SELECT @@character_set_connection')->fetchColumn() === 'utf8mb4', 'UTF-8');
try {
    $pdo->query('SELECT 1; SELECT 2');
    throw new LogicException('Multiple statements accepted');
} catch (PDOException $expected) {
    expect(($expected->errorInfo[1] ?? null) === 1064, 'Multi-statement rejection');
}

$queries = new Queries($pdo);
try {
    $queries->all('SELECT id FROM restricted_example');
    throw new LogicException('Unexpected access to the restricted fixture');
} catch (PDOException $expected) {
    expect(($expected->errorInfo[1] ?? null) === 1142, 'Expected SELECT denial');
}

$pdo->exec('CREATE TEMPORARY TABLE entries (id INT PRIMARY KEY, label VARCHAR(100)) ENGINE=InnoDB');
$label = "árvíz ' ? :id";
$count = Transactions::run($pdo, fn () => $queries->affected(
    'INSERT INTO entries VALUES (:id, :label)', ['id' => 1, 'label' => $label]
));
expect($count === 1 && !$pdo->inTransaction(), 'Commit');
expect($queries->one('SELECT label FROM entries WHERE id = ?', [1]) === ['label' => $label], 'Bound value');
try {
    Transactions::run($pdo, function () use ($queries): void {
        $queries->affected('INSERT INTO entries VALUES (?, ?)', [2, 'rollback']);
        $queries->affected('INSERT INTO entries VALUES (?, ?)', [1, 'duplicate']);
    });
    throw new LogicException('Expected a duplicate key');
} catch (PDOException $expected) {
    expect(($expected->errorInfo[1] ?? null) === 1062, 'Original database error');
}
expect(!$pdo->inTransaction() && $queries->one('SELECT id FROM entries WHERE id = ?', [2]) === null, 'Rollback');
echo "MySQL contract OK: session, permissions, bindings, commit and rollback\n";
