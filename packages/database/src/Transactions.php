<?php
declare(strict_types=1);

namespace ZenitTools\Database;

use LogicException;
use PDO;
use Throwable;

final class Transactions
{
    /** Exactly one owner per transaction; nested calls and manual commits are rejected. */
    public static function run(PDO $connection, callable $work): mixed
    {
        if ($connection->inTransaction()) {
            throw new LogicException('A transaction is already active.');
        }
        $connection->beginTransaction();
        try {
            $result = $work($connection);
            if (!$connection->inTransaction()) {
                throw new LogicException('The callback ended the transaction.');
            }
            $connection->commit();
            return $result;
        } catch (Throwable $error) {
            if ($connection->inTransaction()) {
                $connection->rollBack();
            }
            throw $error;
        }
    }
}
