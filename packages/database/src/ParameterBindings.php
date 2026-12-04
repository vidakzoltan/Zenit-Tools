<?php
declare(strict_types=1);

namespace ZenitTools\Database;

use InvalidArgumentException;

final class ParameterBindings
{
    /**
     * Normalize a single binding style. PDO parses SQL placeholders, never this helper.
     * Literal colons, comments and quoted question marks remain PDO's responsibility.
     */
    public static function normalize(array $parameters): array
    {
        if ($parameters === []) {
            return [];
        }
        $named = null;
        $result = [];
        foreach ($parameters as $key => $value) {
            if (!is_int($key) && !is_string($key)) {
                throw new InvalidArgumentException('Invalid parameter key.');
            }
            $isNamed = is_string($key);
            if ($named !== null && $named !== $isNamed) {
                throw new InvalidArgumentException('Named and positional parameters cannot be mixed.');
            }
            $named = $isNamed;
            if (!$isNamed) {
                $result[] = $value;
                continue;
            }
            $name = str_starts_with($key, ':') ? substr($key, 1) : $key;
            if (preg_match('/^[A-Za-z_][A-Za-z_0-9]*$/D', $name) !== 1
                || array_key_exists(':' . $name, $result)) {
                throw new InvalidArgumentException('Invalid or duplicate named parameter.');
            }
            $result[':' . $name] = $value;
        }
        return $result;
    }
}
