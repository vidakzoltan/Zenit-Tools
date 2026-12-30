<?php
/** Egyetlen JSON-RPC kérés feldolgozása, hálózati és adatbázis-függőség nélkül. */
declare(strict_types=1);

namespace ZenitTools\Mcp;

use InvalidArgumentException;
use JsonException;
use stdClass;

final readonly class ToolServer
{
    /** @var array<string,Tool> */
    private array $tools;

    /** @param iterable<Tool> $tools */
    public function __construct(
        private string $name,
        private string $version,
        private Protocol $protocol,
        private OAuthResource $resource,
        iterable $tools
    ) {
        if (trim($name) === '' || trim($version) === '') throw new InvalidArgumentException('Missing server info');
        json_encode([$name, $version], JSON_THROW_ON_ERROR);
        $registry = [];
        foreach ($tools as $tool) {
            if (!$tool instanceof Tool || isset($registry[$tool->name])) {
                throw new InvalidArgumentException('Invalid or duplicate tool');
            }
            $registry[$tool->name] = $tool;
        }
        ksort($registry, SORT_STRING);
        $this->tools = $registry;
    }

    /** One authenticated request. A notification never runs a tool or yields a response. */
    public function handle(#[\SensitiveParameter] string $json, #[\SensitiveParameter] string $authorization): ?array
    {
        $grant = $this->resource->authenticate($authorization);
        if (strlen($json) > 524288) return self::failure(null, -32600, 'Invalid Request');
        try {
            $request = json_decode($json, false, 64, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return self::failure(null, -32700, 'Parse error');
        }
        if (!$request instanceof stdClass || ($request->jsonrpc ?? null) !== '2.0'
            || !is_string($request->method ?? null) || $request->method === ''
            || property_exists($request, 'error') || property_exists($request, 'result')) {
            return self::failure(null, -32600, 'Invalid Request');
        }
        if (!property_exists($request, 'id')) return null;
        $id = $request->id;
        if (!is_int($id) && !is_string($id)) return self::failure(null, -32600, 'Invalid Request');
        $params = property_exists($request, 'params') ? $request->params : new stdClass();
        if (!$params instanceof stdClass) return self::failure($id, -32602, 'Invalid params');
        $error = $this->protocol->error($params);
        if ($error !== null) return ['jsonrpc' => '2.0', 'id' => $id, 'error' => $error];

        $modern = $this->protocol === Protocol::Modern;
        $method = $request->method;
        if ($method === ($modern ? 'server/discover' : 'initialize')) {
            if (!$modern && (!is_string($params->protocolVersion ?? null)
                || !Protocol::validClient($params->clientInfo ?? null, $params->capabilities ?? null))) {
                return self::failure($id, -32602, 'Invalid params');
            }
            $result = $this->protocol->discovery($this->name, $this->version);
        } elseif ($method === 'ping') {
            $result = [];
        } elseif ($method === 'tools/list') {
            if (property_exists($params, 'cursor')) return self::failure($id, -32602, 'Invalid cursor');
            $result = ['tools' => []];
            foreach ($this->tools as $tool) {
                if ($tool->visibleTo($grant)) $result['tools'][] = $tool->descriptor();
            }
        } elseif ($method === 'tools/call') {
            $name = $params->name ?? null;
            $arguments = property_exists($params, 'arguments') ? $params->arguments : new stdClass();
            if (!is_string($name) || !$arguments instanceof stdClass) {
                return self::failure($id, -32602, 'Invalid params');
            }
            $tool = $this->tools[$name] ?? null;
            $result = $tool?->call($grant, $arguments);
            if ($result === null) return self::failure($id, -32602, 'Unknown tool');
        } else {
            return self::failure($id, -32601, 'Method not found');
        }
        if ($modern) $result['resultType'] = 'complete';
        return ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result ?: new stdClass()];
    }

    private static function failure(string|int|null $id, int $code, string $message): array
    {
        return ['jsonrpc' => '2.0', 'id' => $id, 'error' => compact('code', 'message')];
    }
}
