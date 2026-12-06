<?php
declare(strict_types=1);

namespace ZenitTools\Database;

use PDO;
use PDOStatement;
use RuntimeException;

final class PreparedExecution
{
    /**
     * Run one caller-supplied statement on an existing connection.
     * @param null|callable(string, array): array $adaptParameters
     */
    public static function run(PDO $connection, string $sql, array $parameters = [], ?callable $adaptParameters = null): PDOStatement
    {
        $statement = $connection->prepare($sql);
        if ($statement === false) {
            throw new RuntimeException('PDO_PREPARE_FAILED');
        }
        $bindings = $adaptParameters === null ? $parameters : $adaptParameters($sql, $parameters);
        if (!$statement->execute($bindings)) {
            throw new RuntimeException('PDO_EXECUTE_FAILED');
        }
        return $statement;
    }
}
