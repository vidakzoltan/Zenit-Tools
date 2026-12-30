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
    // A check-only phase can cover nested includes without executing them twice.
    $stages = ['prerequisites' => [], 'entry' => ['a.php'], 'late' => ['b.php']];
    expectSame(['prerequisites' => [], 'entry' => [$a], 'late' => [$b]],
        StartupPlan::prepare($root . DIRECTORY_SEPARATOR, $stages));
    foreach (['entry', 'late'] as $phase) {
        $incomplete = $stages;
        $incomplete[$phase] = ['missing.php'];
        expectFailure('BOOTSTRAP_FILE_UNAVAILABLE', function () use ($root, $incomplete): void {
            StartupPlan::prepare($root, $incomplete);
        });
    }
    foreach ([
        [], ['Entry' => ['a.php']], ['entry' => [1 => 'a.php']],
        ['entry' => ['a.php'], 'late' => ['A.php']],
        ['entry' => ['/a.php']], ['entry' => ['sub\\a.php']],
        ['entry' => ['a.php' . "\0"]], ['entry' => [false]],
    ] as $invalid) {
        expectFailure('BOOTSTRAP_INVALID_PLAN', function () use ($root, $invalid): void {
            StartupPlan::prepare($root, $invalid);
        });
    }
    foreach ([[''], [1 => 'standard'], [false]] as $extensions) {
        expectFailure('BOOTSTRAP_INVALID_PLAN', function () use ($root, $stages, $extensions): void {
            StartupPlan::prepare($root, $stages, $extensions);
        });
    }
    expectSame(['first', 'caller', 'last'], $requestState);
    echo "OK: phases, caller scope, conditional inputs and startup failures.\n";
} finally {
    unlink($a);
    unlink($b);
    rmdir($root);
}
