<?php
declare(strict_types=1);

use ZenitTools\Database\PreparedExecution;

$source = __DIR__ . '/../src/PreparedExecution.php';
if (!is_file($source)) {
    fwrite(STDERR, "FAIL: missing prepared execution component.\n");
    exit(1);
}
require $source;

function expectSame($expected, $actual): void
{
    if ($expected !== $actual) {
        throw new RuntimeException('Unexpected result: ' . var_export($actual, true));
    }
}

$pdo = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$stmt = PreparedExecution::run($pdo, 'SELECT ? AS item', ['sample']);
expectSame('sample', $stmt->fetchColumn());
$sql = 'SELECT :label AS label, :number AS number';
$received = [];
$params = ['raw' => 'Árvíz'];
$stmt = PreparedExecution::run($pdo, $sql, $params, static function (string $query, array $original) use (&$received): array {
    $received[] = [$query, $original];
    return ['label' => $original['raw'], ':number' => '42'];
});
expectSame([[$sql, $params]], $received);
expectSame(['label' => 'Árvíz', 'number' => '42'], $stmt->fetch(PDO::FETCH_ASSOC));

$pdo->exec('CREATE TABLE fixture (label TEXT)');
$sentinel = new LogicException('Synthetic adapter failure');
try {
    PreparedExecution::run($pdo, 'INSERT INTO fixture VALUES (?)', [], static function () use ($sentinel): array {
        throw $sentinel;
    });
    throw new RuntimeException('An adapter failure must not execute a statement.');
} catch (LogicException $error) {
    expectSame($sentinel, $error);
}
expectSame(0, $pdo->query('SELECT count(*) FROM fixture')->fetchColumn());

$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_SILENT);
foreach ([
    ['SELECT missing FROM fixture', [], 'PDO_PREPARE_FAILED'],
    ['INSERT INTO fixture VALUES (?)', ['sample', 'extra'], 'PDO_EXECUTE_FAILED'],
] as [$query, $bindings, $reason]) {
    try {
        PreparedExecution::run($pdo, $query, $bindings);
        throw new LogicException('Expected an explicit failure.');
    } catch (RuntimeException $error) {
        expectSame($reason, $error->getMessage());
    }
}
echo "OK: PDO execution, original parameter adapter, and explicit failures.\n";
