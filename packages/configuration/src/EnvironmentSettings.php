<?php
declare(strict_types=1);

namespace ZenitTools\Configuration;

use UnexpectedValueException;

final class EnvironmentSettings
{
    /** @param null|callable(string): (string|false) $read */
    public static function text(string $name, string $default = '', ?callable $read = null): string
    {
        $value = self::read($name, $read);
        return $value === false ? $default : trim($value);
    }

    /** @param null|callable(string): (string|false) $read */
    public static function enabled(string $name, ?callable $read = null): bool
    {
        return self::read($name, $read) === '1';
    }

    /** @return string|false */
    private static function read(string $name, ?callable $read)
    {
        $value = $read === null ? getenv($name) : $read($name);
        if ($value !== false && !is_string($value)) {
            throw new UnexpectedValueException('CONFIGURATION_SOURCE_INVALID');
        }
        return $value;
    }
}
