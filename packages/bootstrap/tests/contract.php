<?php
declare(strict_types=1);

use ZenitTools\Bootstrap\StartupPlan;

$source = __DIR__ . '/../src/StartupPlan.php';
if (!is_file($source)) {
    fwrite(STDERR, "FAIL: missing startup plan implementation.\n");
    exit(1);
}
require $source;

function expectSame($expected, $actual): void
{
    if ($expected !== $actual) {
        throw new RuntimeException('Unexpected result: ' . var_export($actual, true));
    }
}

function expectFailure(string $code, callable $call): void
{
    try {
        $call();
    } catch (RuntimeException $error) {
        expectSame($code, $error->getMessage());
        return;
    }
    throw new RuntimeException('Expected ' . $code);
}

$root = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'startup-plan-' . bin2hex(random_bytes(6));
mkdir($root, 0700);
try {
    $a = $root . DIRECTORY_SEPARATOR . 'a.php';
    $b = $root . DIRECTORY_SEPARATOR . 'b.php';
    file_put_contents($a, '<?php $requestState[] = "first";');
    file_put_contents($b, '<?php $requestState[] = "last";');
    $plan = StartupPlan::prepare($root, [
        'early' => ['a.php'],
        'services' => ['b.php'],
    ]);
    expectSame(['early' => [$a], 'services' => [$b]], $plan);
    expectSame(false, isset($requestState));
    $requestState = [];
    foreach ($plan['early'] as $path) {
        require_once $path;
    }
    $requestState[] = 'caller';
    foreach ($plan['services'] as $path) {
        require_once $path;
    }
    expectSame(['first', 'caller', 'last'], $requestState);

    expectFailure('BOOTSTRAP_FILE_UNAVAILABLE', function () use ($root): void {
        StartupPlan::prepare($root, ['early' => ['a.php'], 'late' => ['missing.php']]);
    });
    expectFailure('BOOTSTRAP_EXTENSION_UNAVAILABLE', function () use ($root): void {
        StartupPlan::prepare($root, ['core' => ['a.php']], ['synthetic_missing_extension']);
    });
    expectFailure('BOOTSTRAP_INVALID_PLAN', function () use ($root): void {
        StartupPlan::prepare($root, ['early' => ['a.php'], 'late' => ['a.php']]);
    });
    expectFailure('BOOTSTRAP_INVALID_PLAN', function () use ($root): void {
        StartupPlan::prepare($root, ['core' => ['../a.php']]);
    });
    expectFailure('BOOTSTRAP_ROOT_UNAVAILABLE', function (): void {
        StartupPlan::prepare('relative/root', ['core' => ['a.php']]);
    });
    expectSame(['core' => [$a]], StartupPlan::prepare($root, ['core' => ['a.php']], ['standard']));
    echo "OK: ordered phases, caller include scope and startup failure contracts.\n";
} finally {
    unlink($a);
    unlink($b);
    rmdir($root);
}
