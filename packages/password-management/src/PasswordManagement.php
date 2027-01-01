<?php
declare(strict_types=1);

namespace ZenitTools\PasswordManagement;

use DomainException;
use InvalidArgumentException;
use SensitiveParameter;

/** Credential policy and single-use links. The caller owns authorization and atomic storage. */
final readonly class PasswordManagement
{
    public const INVITATION = 'invitation';
    public const ADDRESS = 'verify-address';
    public const RESET = 'reset';
    public const MAX_BYTES = 72;

    public function __construct(public int $minimumCharacters = 15)
    {
        if ($minimumCharacters < 8 || $minimumCharacters > self::MAX_BYTES) {
            throw new InvalidArgumentException('PASSWORD_POLICY_INVALID');
        }
    }

    /** Existing credentials are verified independently of today's creation policy. */
    public static function verify(#[SensitiveParameter] string $password, #[SensitiveParameter] string $hash): bool
    {
        if ($password === '' || $hash === '' || str_contains($password, "\0")
            || (str_starts_with($hash, '$2') && strlen($password) > self::MAX_BYTES)) {
            return false;
        }
        return password_verify($password, $hash);
    }

    /**
     * Call after verifying the current password or authorizing a link, in the same transaction.
     * The blocklist must explicitly return false. Saving and revocation must succeed together.
     */
    public function replace(
        #[SensitiveParameter] ?string $previousHash,
        #[SensitiveParameter] string $password,
        #[SensitiveParameter] string $confirmation,
        callable $isBlocked,
        callable $saveAndRevoke
    ): void {
        if (strlen($password) > self::MAX_BYTES || !hash_equals($password, $confirmation)
            || preg_match('/[\r\n\x00]/', $password) || preg_match('/\S/u', $password) !== 1
            || preg_match_all('/./us', $password) < $this->minimumCharacters
            || $isBlocked($password) !== false
            || ($previousHash !== null && ($previousHash === '' || self::verify($password, $previousHash)))) {
            throw new DomainException('PASSWORD_REJECTED');
        }
        $hash = password_hash($password, PASSWORD_DEFAULT);
        if ($saveAndRevoke($hash) !== true) {
            throw new DomainException('PASSWORD_NOT_SAVED');
        }
    }

    /** Generate only when handing a link to the delivery adapter. Persist only the digest. */
    public static function issueToken(): string
    {
        return bin2hex(random_bytes(32));
    }

    public static function digest(#[SensitiveParameter] string $token): string
    {
        if (!preg_match('/\A[a-f0-9]{64}\z/', $token)) {
            throw new DomainException('LINK_REJECTED');
        }
        return hash('sha256', $token);
    }

    public static function lifetimeMinutes(string $purpose): int
    {
        return match ($purpose) {
            self::INVITATION, self::ADDRESS => 1440,
            self::RESET => 30,
            default => throw new DomainException('LINK_REJECTED'),
        };
    }

    /**
     * Accept only a trusted, freshly locked record. Supply the original token from the link.
     * The claim must atomically match and consume that live record. Roll back on any later error.
     */
    public static function consume(
        string $purpose,
        string $audience,
        #[SensitiveParameter] string $token,
        #[SensitiveParameter] array $locked,
        callable $claim
    ): void {
        $digest = self::digest($token);
        $allowed = match ($purpose) {
            self::INVITATION => ($locked['hasPassword'] ?? null) === false
                && ($locked['invitationAllowed'] ?? null) === true,
            self::ADDRESS => ($locked['hasPassword'] ?? null) === true,
            self::RESET => ($locked['hasPassword'] ?? null) === true
                && ($locked['verifiedAddress'] ?? null) === true,
            default => false,
        };
        if (!$allowed || $audience === '' || ($locked['audience'] ?? null) !== $audience
            || ($locked['purpose'] ?? null) !== $purpose
            || !is_int($locked['remainingSeconds'] ?? null) || $locked['remainingSeconds'] <= 0
            || $locked['remainingSeconds'] > self::lifetimeMinutes($purpose) * 60
            || !is_string($locked['digest'] ?? null)
            || !hash_equals($locked['digest'], $digest) || $claim($digest) !== true) {
            throw new DomainException('LINK_REJECTED');
        }
    }
}
