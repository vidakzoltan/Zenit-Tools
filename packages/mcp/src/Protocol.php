<?php
/** Az alkalmazás által kiválasztott MCP üzenetformátum. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

use stdClass;

enum Protocol: string
{
    case Legacy = '2025-03-26';
    case Modern = '2026-07-28';

    private const PREFIX = 'io.modelcontextprotocol/';

    /** Validate the request metadata before routing. */
    public function error(stdClass $params): ?array
    {
        $invalid = ['code' => -32602, 'message' => 'Invalid params'];
        if (property_exists($params, '_meta') && !($params->_meta instanceof stdClass)) {
            return $invalid;
        }
        $meta = $params->_meta ?? new stdClass();
        $version = $meta->{self::PREFIX . 'protocolVersion'} ?? null;
        if ($this === self::Legacy) {
            return property_exists($meta, self::PREFIX . 'protocolVersion') ? $invalid : null;
        }
        if (!is_string($version) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $version)) return $invalid;
        if ($version !== $this->value) {
            return ['code' => -32022, 'message' => 'Unsupported protocol version',
                'data' => ['supported' => [$this->value], 'requested' => $version]];
        }
        $info = $meta->{self::PREFIX . 'clientInfo'} ?? null;
        $capabilities = $meta->{self::PREFIX . 'clientCapabilities'} ?? null;
        if (!$capabilities instanceof stdClass) return $invalid;
        if (property_exists($meta, self::PREFIX . 'clientInfo') && !self::validClient($info, $capabilities)) {
            return $invalid;
        }
        return null;
    }

    public static function validClient(mixed $info, mixed $capabilities): bool
    {
        return $capabilities instanceof stdClass && $info instanceof stdClass
            && is_string($info->name ?? null) && $info->name !== ''
            && is_string($info->version ?? null) && $info->version !== '';
    }

    public function discovery(string $name, string $version): array
    {
        $server = ['name' => $name, 'version' => $version];
        if ($this === self::Legacy) {
            return ['protocolVersion' => $this->value, 'serverInfo' => $server,
                'capabilities' => ['tools' => ['listChanged' => false]]];
        }
        return ['supportedVersions' => [$this->value], 'capabilities' => ['tools' => new stdClass()],
            '_meta' => [self::PREFIX . 'serverInfo' => $server]];
    }
}
