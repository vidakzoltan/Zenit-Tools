<?php
declare(strict_types=1);

namespace ZenitTools\Security;

final class HtmlEscaper
{
    /** Suitable for HTML text and quoted HTML attributes, not URLs or JavaScript. */
    public static function text(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
