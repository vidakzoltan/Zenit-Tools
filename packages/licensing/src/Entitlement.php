<?php
declare(strict_types=1);

namespace ZenitTools\Licensing;

use InvalidArgumentException;

/** An authoritative, application-scoped snapshot supplied by a trusted provider. */
final readonly class Entitlement
{
    /** @param list<string> $features Server-side feature identifiers, never client input. */
    public function __construct(
        public string $application,
        public string $subject,
        public string $package,
        public string $activatedOn,
        public string $expiresOn,
        public bool $revoked,
        public bool $reservationActive,
        public array $features
    ) {
        if ($application === '' || $subject === '' || $package === ''
            || !self::validDate($activatedOn) || !self::validDate($expiresOn)) {
            throw new InvalidArgumentException('Invalid entitlement metadata.');
        }
        foreach ($features as $feature) {
            if (!is_string($feature) || $feature === '') {
                throw new InvalidArgumentException('Invalid entitlement feature.');
            }
        }
        if (!array_is_list($features)) {
            throw new InvalidArgumentException('Entitlement features must be a list.');
        }
    }

    private static function validDate(string $value): bool
    {
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/D', $value) !== 1) {
            return false;
        }
        [$year, $month, $day] = array_map('intval', explode('-', $value));
        return checkdate($month, $day, $year);
    }
}
