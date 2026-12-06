<?php

declare(strict_types=1);

use ZenitTools\ErrorHandling\JsonError;

$source = __DIR__ . '/../src/JsonError.php';
if (isset($argv[1])) {
    require $source;
    register_shutdown_function(static function (): void {
        fwrite(STDERR, 'HTTP ' . http_response_code() . PHP_EOL);
    });

    switch ($argv[1]) {
        case 'public-error':
            JsonError::send(404, 'A tétel nem található.');
        case 'internal-error':
            JsonError::send(503, 'SERVICE_UNAVAILABLE', 'CATALOG_READ_FAILED');
        case 'invalid-utf8':
            JsonError::send(400, "bad\xff");
        case 'success-status':
            try {
                JsonError::send(200, 'Not an error');
            } catch (InvalidArgumentException) {
                exit(12);
            }
        case 'invalid-diagnostic':
            try {
                JsonError::send(500, 'Internal error', "PRIVATE DETAIL\nforged log");
            } catch (InvalidArgumentException) {
                exit(13);
            }
    }
    exit(99);
}

if (!is_file($source)) {
    fwrite(STDERR, "FAIL: the standalone JSON error component is missing.\n");
    exit(1);
}

function runCase(string $case): array
{
    $process = proc_open(
        [PHP_BINARY, '-n', '-d', 'log_errors=1', '-d', 'error_log=/dev/stderr', __FILE__, $case],
        [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
        $pipes
    );
    if (!is_resource($process)) {
        throw new RuntimeException('Unable to start PHP fixture');
    }
    $stdout = stream_get_contents($pipes[1]);
    $stderr = stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    $status = proc_close($process);
    return [$status, $stdout, $stderr];
}

foreach ([
    ['public-error', 404, 'A tétel nem található.', null],
    ['internal-error', 503, 'SERVICE_UNAVAILABLE', 'CATALOG_READ_FAILED'],
    ['invalid-utf8', 400, 'bad�', null],
] as [$case, $httpStatus, $publicError, $diagnostic]) {
    [$exit, $stdout, $stderr] = runCase($case);
    if ($exit !== 0 || json_decode($stdout, true, flags: JSON_THROW_ON_ERROR) !== [
        'ok' => false, 'error' => $publicError,
    ] || !str_contains($stderr, "HTTP {$httpStatus}\n")) {
        throw new RuntimeException('Unexpected client response in ' . $case);
    }
    if ($diagnostic === null ? $stderr !== "HTTP {$httpStatus}\n" : !str_contains($stderr, '[JsonError] ' . $diagnostic)) {
        throw new RuntimeException('Unexpected diagnostic in ' . $case);
    }
    if ($diagnostic !== null && str_contains($stderr, $publicError)) {
        throw new RuntimeException('Public message was unexpectedly copied to the diagnostic');
    }
}
foreach (['success-status' => 12, 'invalid-diagnostic' => 13] as $case => $expected) {
    [$exit, $stdout, $stderr] = runCase($case);
    if ($exit !== $expected || $stdout !== '' || $stderr !== "HTTP \n") {
        throw new RuntimeException('Invalid arguments emitted a response or diagnostic in ' . $case);
    }
}

echo "OK: JSON error envelope, status, UTF-8 recovery and bounded diagnostics.\n";
