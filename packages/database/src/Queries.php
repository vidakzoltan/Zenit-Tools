<?php
declare(strict_types=1);

namespace ZenitTools\Database;

use PDO;
use PDOStatement;

final class Queries
{
    public function __construct(private readonly PDO $connection)
    {
    }

    public function statement(string $sql, array $parameters = []): PDOStatement
    {
        return PreparedExecution::run(
            $this->connection,
            $sql,
            $parameters,
            static fn (string $sql, array $input): array => ParameterBindings::normalize($input),
        );
    }

    public function one(string $sql, array $parameters = []): ?array
    {
        $row = $this->statement($sql, $parameters)->fetch(PDO::FETCH_ASSOC);
        return $row === false ? null : $row;
    }

    public function all(string $sql, array $parameters = []): array
    {
        return $this->statement($sql, $parameters)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function affected(string $sql, array $parameters = []): int
    {
        return $this->statement($sql, $parameters)->rowCount();
    }
}
