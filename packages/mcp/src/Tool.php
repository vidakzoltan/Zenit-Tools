<?php
/** Eszközleírás, hozzáférés, bemenet és egyszeri jóváhagyás. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

use Closure;
use InvalidArgumentException;
use stdClass;
use Throwable;

final readonly class Tool
{
    /**
     * @param list<string> $scopes
     * @param Closure(AccessGrant):bool $allowed   Current application policy
     * @param Closure(stdClass):bool $validate     Full input contract
     * @param Closure(AccessGrant,stdClass):string $run   Safe text for the client
     */
    public function __construct(
        public string $name,
        private string $description,
        private array $inputSchema,
        private array $scopes,
        private Closure $allowed,
        private Closure $validate,
        private Closure $run,
        private bool $readOnly,
        private ?ApprovalStore $approvals = null
    ) {
        if (!preg_match('/^[A-Za-z0-9._-]{1,128}$/D', $name) || trim($description) === ''
            || ($inputSchema['type'] ?? null) !== 'object'
            || !$scopes || !AccessGrant::validScopes($scopes)
            || $readOnly !== ($approvals === null)) {
            throw new InvalidArgumentException('Invalid tool contract');
        }
        json_encode([$description, $inputSchema], JSON_THROW_ON_ERROR, 64);
    }

    public function visibleTo(AccessGrant $grant): bool
    {
        return $grant->allows($this->scopes) && $this->permitted($grant);
    }

    private function permitted(AccessGrant $grant): bool
    {
        try {
            return ($this->allowed)($grant) === true;
        } catch (Throwable) {
            return false;
        }
    }

    public function descriptor(): array
    {
        return [
            'name' => $this->name,
            'description' => $this->description,
            'inputSchema' => $this->inputSchema,
            'annotations' => ['readOnlyHint' => $this->readOnly],
        ];
    }

    /** Null hides denied names in the same way as an unknown tool. */
    public function call(AccessGrant $grant, stdClass $arguments): ?array
    {
        if ($grant->expiresAt <= time()) throw new \UnexpectedValueException('Invalid access token');
        if (!$this->permitted($grant)) return null;
        if (!$grant->allows($this->scopes)) throw new ScopeRequired($this->scopes);
        try {
            $input = json_encode($arguments, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION, 64);
            // Validate an independent copy. An adapter cannot change the approved arguments here.
            if (($this->validate)(json_decode($input, false, 64, JSON_THROW_ON_ERROR)) !== true) {
                return self::text('Invalid tool input', true);
            }
            if ($grant->expiresAt <= time()) return self::text('Authorization expired', true);
            if ($this->approvals !== null) {
                if (!$this->approvals->consume($grant, $this->name, $input)) {
                    return self::text('Approval required', true);
                }
                if ($grant->expiresAt <= time()) return self::text('Authorization expired', true);
            }
            $text = ($this->run)($grant, $arguments);
            if (is_string($text) && preg_match('//u', $text)) return self::text($text, false);
        } catch (Throwable) {
            // Diagnostics belong to the host. A failed response is never retried here.
        }
        return self::text('Tool execution failed', true);
    }

    private static function text(string $text, bool $error): array
    {
        return ['content' => [['type' => 'text', 'text' => $text]], 'isError' => $error];
    }
}
