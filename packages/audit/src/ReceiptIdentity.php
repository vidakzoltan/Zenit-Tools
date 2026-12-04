<?php
declare(strict_types=1);

namespace ZenitTools\Audit;

use InvalidArgumentException;

final class ReceiptIdentity
{
    public static function validate(string $requestId, string $digest): void
    {
        if (preg_match('/^[A-Za-z0-9_.:-]{8,100}$/D', $requestId) !== 1
            || preg_match('/^[a-f0-9]{64}$/D', $digest) !== 1) {
            throw new InvalidArgumentException('Invalid mutation receipt identity.');
        }
    }

    /** Associative key order does not change the digest; list order does. */
    public static function fingerprint(string $operation, array $payload): string
    {
        if ($operation === '') {
            throw new InvalidArgumentException('An operation name is required.');
        }
        return hash('sha256', json_encode(
            [$operation, self::canonical($payload)],
            JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION
        ));
    }

    private static function canonical(array $value): array
    {
        if (!array_is_list($value)) {
            ksort($value, SORT_STRING);
        }
        foreach ($value as &$item) {
            if (is_array($item)) {
                $item = self::canonical($item);
            }
        }
        unset($item);
        return $value;
    }
}
