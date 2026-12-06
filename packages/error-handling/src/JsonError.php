<?php

declare(strict_types=1);

namespace ZenitTools\ErrorHandling;

use InvalidArgumentException;

final class JsonError
{
    /**
     * Send a caller-selected public error and end the request.
     * Pass only a fixed diagnostic identifier, never exception or request data.
     */
    public static function send(int $status, string $publicError, ?string $diagnosticCode = null): never
    {
        if ($status < 400 || $status > 599) {
            throw new InvalidArgumentException('Expected an HTTP error status.');
        }
        if ($diagnosticCode !== null && preg_match('/\A[A-Z][A-Z0-9_]{0,63}\z/', $diagnosticCode) !== 1) {
            throw new InvalidArgumentException('Expected a fixed diagnostic code.');
        }

        if ($diagnosticCode !== null) {
            error_log('[JsonError] ' . $diagnosticCode);
        }
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode(
            ['ok' => false, 'error' => $publicError],
            JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR,
        );
        exit;
    }
}
