<?php
/** Külön jóváhagyott előnézet ellenőrzése a változtatás előtt. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

interface ApprovalStore
{
    /**
     * Atomically consume a live, single-use human approval for this principal,
     * resource, tool and exact input. Check expiry and the previewed state.
     * A caller-supplied confirmation alone cannot constitute approval.
     */
    public function consume(AccessGrant $grant, string $tool, string $argumentsJson): bool;
}
