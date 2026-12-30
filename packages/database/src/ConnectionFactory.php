<?php
declare(strict_types=1);

namespace ZenitTools\Database;

use InvalidArgumentException;
use PDO;

final class ConnectionFactory
{
    /** The caller selects the target and supplies credentials; no fallback is attempted. */
    public static function mysqlDsn(array $target): string
    {
        $host = $target['host'] ?? null;
        $name = $target['name'] ?? null;
        $port = $target['port'] ?? 3306;
        $charset = $target['charset'] ?? 'utf8mb4';

        if (!is_string($host) || preg_match('/^[A-Za-z0-9._:-]{1,253}$/D', $host) !== 1
            || !is_string($name) || preg_match('/^[A-Za-z0-9_-]{1,64}$/D', $name) !== 1
            || !is_int($port) || $port < 1 || $port > 65535
            || !is_string($charset) || preg_match('/^[A-Za-z0-9_]{1,32}$/D', $charset) !== 1) {
            throw new InvalidArgumentException('Invalid database target.');
        }

        return sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $host, $port, $name, $charset);
    }

    public static function connect(array $target, string $username, string $password): PDO
    {
        if ($username === '' || str_contains($username, "\0")) {
            throw new InvalidArgumentException('Invalid database username.');
        }
        $dsn = self::mysqlDsn($target);
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        if (defined('Pdo\\Mysql::ATTR_MULTI_STATEMENTS')) {
            $options[\Pdo\Mysql::ATTR_MULTI_STATEMENTS] = false;
        } elseif (defined('PDO::MYSQL_ATTR_MULTI_STATEMENTS')) {
            $options[constant('PDO::MYSQL_ATTR_MULTI_STATEMENTS')] = false;
        }
        return new PDO($dsn, $username, $password, $options);
    }
}
