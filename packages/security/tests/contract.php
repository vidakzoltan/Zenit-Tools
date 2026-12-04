<?php
declare(strict_types=1);

require_once __DIR__ . '/../src/CsrfTokens.php';
require_once __DIR__ . '/../src/HtmlEscaper.php';

use ZenitTools\Security\CsrfTokens;
use ZenitTools\Security\HtmlEscaper;

function check(bool $ok, string $message): void
{
    if (!$ok) {
        throw new RuntimeException($message);
    }
}

// Two unrelated consumers choose their own session namespace without globals.
$inventory = [];
$ledger = [];
$first = CsrfTokens::issue($inventory, 'inventory_token');
$second = CsrfTokens::issue($ledger, 'ledger_token');
check(strlen($first) === 64 && $first !== $second, 'Independent tokens');
check(CsrfTokens::issue($inventory, 'inventory_token') === $first, 'Stable request token');
check(CsrfTokens::verify($inventory, $first, 'inventory_token'), 'Valid token');
check(!CsrfTokens::verify($ledger, $first, 'ledger_token'), 'No cross-consumer token');
check(!CsrfTokens::verify($inventory, ['bad'], 'inventory_token'), 'Invalid input type');
check(!CsrfTokens::verify([], str_repeat('0', 64)), 'Missing session token');
check(CsrfTokens::rotate($inventory, 'inventory_token') !== $first, 'Rotate');
check(!CsrfTokens::verify($inventory, $first, 'inventory_token'), 'Revoked token');
check(HtmlEscaper::text('a"&<b>') === 'a&quot;&amp;&lt;b&gt;', 'HTML escaping');

echo "security contract OK\n";
