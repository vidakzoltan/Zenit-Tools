<?php
declare(strict_types=1);

namespace ZenitTools\Audit;

use InvalidArgumentException;
use PDO;
use PDOException;
use RuntimeException;

/** A consumer-owned table with unique request ID, 64-char hash and nullable JSON result. */
final class PdoReceiptLedger implements ReceiptLedger
{
    private readonly string $table;
    private readonly string $id;
    private readonly string $hash;
    private readonly string $result;

    public function __construct(
        private readonly PDO $connection,
        string $table,
        string $idColumn,
        string $hashColumn,
        string $resultColumn,
        private readonly string $dialect = 'mysql',
    ) {
        if (!in_array($dialect, ['mysql', 'sqlite'], true)) {
            throw new InvalidArgumentException('Unsupported receipt ledger dialect.');
        }
        $this->table = self::quote($table);
        $this->id = self::quote($idColumn);
        $this->hash = self::quote($hashColumn);
        $this->result = self::quote($resultColumn);
    }

    public function connection(): PDO
    {
        return $this->connection;
    }

    public function begin(string $requestId, string $digest): ?array
    {
        ReceiptIdentity::validate($requestId, $digest);
        $this->requireTransaction();
        $prior = $this->lookup($requestId);
        if ($prior !== null) {
            return $this->replay($prior, $digest);
        }
        try {
            $insert = $this->connection->prepare("INSERT INTO {$this->table} ({$this->id}, {$this->hash}) VALUES (?, ?)");
            $insert->execute([$requestId, $digest]);
            return null;
        } catch (PDOException $error) {
            // Only a unique-key collision can represent a concurrent completed request.
            if ((string) $error->getCode() !== '23000') {
                throw $error;
            }
            $prior = $this->lookup($requestId);
            if ($prior === null) {
                throw $error;
            }
            return $this->replay($prior, $digest);
        }
    }

    public function finish(string $requestId, array $result): void
    {
        $this->requireTransaction();
        $json = json_encode($result, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        $statement = $this->connection->prepare(
            "UPDATE {$this->table} SET {$this->result} = ? WHERE {$this->id} = ? AND {$this->result} IS NULL"
        );
        $statement->execute([$json, $requestId]);
        if ($statement->rowCount() !== 1) {
            throw new RuntimeException('The mutation receipt could not be finalized.');
        }
    }

    private function lookup(string $requestId): ?array
    {
        $locking = $this->dialect === 'mysql' ? ' FOR UPDATE' : '';
        $statement = $this->connection->prepare(
            "SELECT {$this->hash} AS digest, {$this->result} AS result FROM {$this->table} WHERE {$this->id} = ?" . $locking
        );
        $statement->execute([$requestId]);
        $row = $statement->fetch(PDO::FETCH_ASSOC);
        return $row === false ? null : $row;
    }

    private function replay(array $row, string $digest): array
    {
        if (!is_string($row['digest'] ?? null) || !hash_equals($row['digest'], $digest)) {
            throw new RuntimeException('Request ID reused with a different payload.');
        }
        if (!is_string($row['result'] ?? null)) {
            throw new RuntimeException('The previous mutation has an unknown result.');
        }
        $result = json_decode($row['result'], true, 64, JSON_THROW_ON_ERROR);
        if (!is_array($result)) {
            throw new RuntimeException('The previous mutation result is invalid.');
        }
        return $result;
    }

    private function requireTransaction(): void
    {
        if (!$this->connection->inTransaction()) {
            throw new RuntimeException('A mutation receipt requires an active transaction.');
        }
    }

    private static function quote(string $identifier): string
    {
        if (preg_match('/^[A-Za-z_][A-Za-z_0-9]{0,63}$/D', $identifier) !== 1) {
            throw new InvalidArgumentException('Invalid receipt ledger identifier.');
        }
        return '`' . $identifier . '`';
    }
}
