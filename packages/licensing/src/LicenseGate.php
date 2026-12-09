<?php
declare(strict_types=1);

namespace ZenitTools\Licensing;

use DateTimeImmutable;
use Throwable;

/** Fresh, fail-closed entitlement decision without storage or transport coupling. */
final class LicenseGate
{
    public static function allows(
        EntitlementProvider $provider,
        string $application,
        string $subject,
        string $sessionProof,
        string $feature,
        DateTimeImmutable $today
    ): bool {
        if ($application === '' || $subject === '' || $sessionProof === '' || $feature === '') {
            return false;
        }

        try {
            $grant = $provider->findCurrent($application, $subject, $sessionProof);
        } catch (Throwable) {
            // The caller handles diagnostics; never disclose provider errors or proofs.
            return false;
        }

        $day = $today->format('Y-m-d');
        return $grant !== null
            && $grant->application === $application
            && $grant->subject === $subject
            && !$grant->revoked
            && $grant->reservationActive
            && $grant->activatedOn <= $day
            && $grant->expiresOn >= $day
            && in_array($feature, $grant->features, true);
    }
}
