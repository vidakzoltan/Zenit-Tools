<?php
declare(strict_types=1);

namespace ZenitTools\Audit;

use PDO;

interface ReceiptLedger
{
    /** Receipts and business rows must be on the identical connection. */
    public function connection(): PDO;

    /** Called inside the business transaction; null reserves a new id, array replays. */
    public function begin(string $requestId, string $digest): ?array;

    /** Called once for a newly reserved id, within the same transaction. */
    public function finish(string $requestId, array $result): void;
}
