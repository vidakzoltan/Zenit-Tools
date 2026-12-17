<?php
declare(strict_types=1);

use ZenitTools\Configuration\EnvironmentSettings;

require dirname(__DIR__) . '/src/EnvironmentSettings.php';

function check($actual, $expected, string $case): void
{
    if ($actual !== $expected) {
        throw new RuntimeException($case);
    }
}

$key = 'EXAMPLE_PREVIEW';
$default = ' default ';
foreach ([
    [false, $default, false],
    ['', '', false],
    [" \t\n", '', false],
    ['0', '0', false],
    ['true', 'true', false],
    ['1', '1', true],
    [' 1 ', '1', false],
    ['  sample path  ', 'sample path', false],
] as [$raw, $text, $enabled]) {
    // Independent consumer backed by an injected configuration source.
    $read = static function (string $name) use ($key, $raw) {
        check($name, $key, 'Source receives only the requested key');
        return $raw;
    };
    check(EnvironmentSettings::text($key, $default, $read), $text, 'Injected text');
    check(EnvironmentSettings::enabled($key, $read), $enabled, 'Injected flag');

    // Standalone CLI consumer backed by the normal PHP environment.
    putenv($raw === false ? $key : $key . '=' . $raw);
    check(EnvironmentSettings::text($key, $default), $text, 'Process text');
    check(EnvironmentSettings::enabled($key), $enabled, 'Process flag');
}
putenv($key);

foreach (['text', 'enabled'] as $method) {
    try {
        $read = static function () { return true; };
        if ($method === 'text') {
            EnvironmentSettings::text($key, '', $read);
        } else {
            EnvironmentSettings::enabled($key, $read);
        }
        throw new RuntimeException('An invalid provider value must be rejected');
    } catch (UnexpectedValueException $error) {
        check($error->getMessage(), 'CONFIGURATION_SOURCE_INVALID', 'Safe source error');
    }
}

echo "STD-003 environment configuration contract OK\n";
