<?php
declare(strict_types=1);

namespace ZenitTools\Audit;

use LogicException;
use PDO;
use RuntimeException;
use Throwable;

final class MutationReceipts
{
    /** The caller-owned work must persist both the mutation and its audit events here. */
    public static function apply(
        PDO $connection,
        ReceiptLedger $ledger,
        string $requestId,
        string $digest,
        callable $work,
    ): array {
        ReceiptIdentity::validate($requestId, $digest);
        if ($ledger->connection() !== $connection) {
            throw new LogicException('Receipt and business mutation must use the same connection.');
        }
        if ($connection->inTransaction()) {
            throw new LogicException('A mutation transaction is already active.');
        }
        $connection->beginTransaction();
        try {
            $previous = $ledger->begin($requestId, $digest);
            if ($previous !== null) {
                $connection->commit();
                return ['replayed' => true, 'result' => $previous];
            }
            $result = $work($connection);
            if (!is_array($result)) {
                throw new RuntimeException('The mutation result must be an array.');
            }
            $ledger->finish($requestId, $result);
            if (!$connection->inTransaction()) {
                throw new LogicException('The consumer ended the mutation transaction.');
            }
            $connection->commit();
            return ['replayed' => false, 'result' => $result];
        } catch (Throwable $error) {
            if ($connection->inTransaction()) {
                $connection->rollBack();
            }
            throw $error;
        }
    }
}
