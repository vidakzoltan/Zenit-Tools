<?php
declare(strict_types=1);

namespace ZenitTools\Database;

use LogicException;
use PDO;
use RuntimeException;
use Throwable;

final class Transactions
{
    /** Exactly one owner per transaction; nested calls and manual commits are rejected. */
    public static function run(PDO $connection, callable $work): mixed
    {
        if ($connection->inTransaction()) {
            throw new LogicException('A transaction is already active.');
        }
        if (!$connection->beginTransaction()) {
            throw new RuntimeException('PDO_BEGIN_FAILED');
        }
        try {
            $result = $work($connection);
            if (!$connection->inTransaction()) {
                throw new LogicException('The callback ended the transaction.');
            }
            if (!$connection->commit()) {
                throw new RuntimeException('PDO_COMMIT_FAILED');
            }
            return $result;
        } catch (Throwable $error) {
            if ($connection->inTransaction() && !$connection->rollBack()) {
                throw new RuntimeException('PDO_ROLLBACK_FAILED', 0, $error);
            }
            throw $error;
        }
    }
}
