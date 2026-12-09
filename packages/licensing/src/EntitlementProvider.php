<?php
declare(strict_types=1);

namespace ZenitTools\Licensing;

/**
 * A trusted, server-side provider verifies identity, application scope and the
 * current reservation against its authoritative source on every request.
 */
interface EntitlementProvider
{
    public function findCurrent(string $application, string $subject, string $sessionProof): ?Entitlement;
}
