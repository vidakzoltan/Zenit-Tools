<?php
/** Az alkalmazás ebből állíthatja össze a 403-as hatókörkérést. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

final class ScopeRequired extends \RuntimeException
{
    /** @param list<string> $scopes */
    public function __construct(public readonly array $scopes)
    {
        parent::__construct('Insufficient scope');
    }
}
