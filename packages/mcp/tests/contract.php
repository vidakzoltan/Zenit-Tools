<?php
/** STD-012. Két fiktív szolgáltatás jogosultságait és üzeneteit ellenőrzi. */
declare(strict_types=1);

use ZenitTools\Mcp\{AccessGrant, ApprovalStore, OAuthResource, Protocol, ScopeRequired, TokenVerifier, Tool, ToolServer};

spl_autoload_register(static function (string $class): void {
    $prefix = 'ZenitTools\\Mcp\\';
    if (str_starts_with($class, $prefix)) {
        require dirname(__DIR__) . '/src/' . substr($class, strlen($prefix)) . '.php';
    }
});

function check(bool $ok, string $test): void
{
    if (!$ok) throw new LogicException($test);
}

function rejects(string $class, callable $work): void
{
    try {
        $work();
    } catch (Throwable $e) {
        check($e instanceof $class && !str_contains($e->getMessage(), 'private-text'), 'Unsafe failure');
        return;
    }
    throw new LogicException('Expected ' . $class);
}

final class FixtureTokens implements TokenVerifier
{
    public int $calls = 0;
    public bool $active = true;
    public array $scopes = ['list', 'edit'];

    public function verify(#[SensitiveParameter] string $token): ?AccessGrant
    {
        ++$this->calls;
        if ($token === 'failed') throw new RuntimeException('private-text');
        if (!$this->active || $token === 'unknown') return null;
        return new AccessGrant(
            $token === 'issuer' ? 'other' : 'issuer',
            $token === 'audience' ? 'other' : 'gallery',
            $token === 'other' ? 'second' : 'first',
            $token === 'expired' ? time() - 10 : time() + 300,
            $this->scopes
        );
    }
}

final class FixtureApproval implements ApprovalStore
{
    public ?array $permit = null;
    public int $expiresAt = 0;
    public int $revision = 1;

    public function consume(AccessGrant $grant, string $tool, string $argumentsJson): bool
    {
        if (time() >= $this->expiresAt
            || $this->permit !== [$grant->issuer, $grant->audience, $grant->subject, $tool, $argumentsJson, $this->revision]) {
            return false;
        }
        $this->permit = null;
        return true;
    }
}

function rpc(ToolServer $server, string $method, array $params = [], string $token = 'current'): array
{
    $json = json_encode(['jsonrpc' => '2.0', 'id' => 0, 'method' => $method, 'params' => (object) $params], JSON_THROW_ON_ERROR);
    $answer = $server->handle($json, 'Bearer ' . $token);
    check($answer['id'] === 0 && $answer['jsonrpc'] === '2.0', 'Response envelope');
    check(!str_contains(json_encode($answer, JSON_THROW_ON_ERROR), 'private-text'), 'Diagnostics leaked');
    return $answer;
}

$provider = new FixtureTokens();
$resource = new OAuthResource('issuer', 'gallery', $provider);
foreach (['', 'Basic current', 'Bearer ', "Bearer x\n", 'Bearer current another', 'Bearer unknown',
          'Bearer expired', 'Bearer audience', 'Bearer issuer', 'Bearer failed'] as $header) {
    rejects(UnexpectedValueException::class, fn() => $resource->authenticate($header));
}
check($resource->authenticate('bearer current')->subject === 'first', 'Valid grant');
rejects(InvalidArgumentException::class, fn() => new AccessGrant('iss', 'aud', 'name', time() + 1, ['a b']));

$policyOn = true;
$policy = static function (AccessGrant $grant) use (&$policyOn): bool {
    return $policyOn && $grant->subject !== '';
};
$schema = ['type' => 'object', 'properties' => ['tag' => ['type' => 'string']],
    'required' => ['tag'], 'additionalProperties' => false];
$validate = static fn(stdClass $args): bool => array_keys((array) $args) === ['tag']
    && is_string($args->tag) && $args->tag !== '';
$preview = new Tool('inspect', 'Preview tag', $schema, ['list'], $policy, $validate,
    static fn(AccessGrant $grant, stdClass $args): string => 'preview ' . $args->tag, readOnly: true);
$store = new FixtureApproval();
$changes = 0;
$write = new Tool('save', 'Save tag', $schema, ['list', 'edit'], $policy, $validate,
    static function (AccessGrant $grant, stdClass $args) use (&$changes): string {
        ++$changes;
        return 'saved ' . $args->tag;
    }, readOnly: false, approvals: $store);
$server = new ToolServer('gallery', '1', Protocol::Legacy, $resource, [$preview, $write]);
$auth = 'Bearer current';
check($server->handle('{', $auth)['error']['code'] === -32700, 'JSON parse error');
foreach ([str_repeat(' ', 524289), '[]', 'null', '{}', '{"jsonrpc":"2.0","method":"ping","id":null}',
          '{"jsonrpc":"2.0","method":"ping","id":1.5}'] as $input) {
    check($server->handle($input, $auth)['error']['code'] === -32600, 'Invalid message');
}
check($server->handle('{"jsonrpc":"2.0","method":"tools/call","params":{"name":"save"}}', $auth) === null,
    'Notification must not call a tool');
check($server->handle('{"jsonrpc":"2.0","id":"a","method":"ping"}', $auth)['id'] === 'a', 'String id');
check(rpc($server, 'missing')['error']['code'] === -32601, 'Unknown method');
$hello = rpc($server, 'initialize', ['protocolVersion'=>'2025-03-26', 'capabilities'=>(object) [],
    'clientInfo'=>['name'=>'exhibit','version'=>'1']]);
check($hello['result']['protocolVersion'] === '2025-03-26' && isset($hello['result']['capabilities']['tools']), 'Handshake');
$input = ['arguments' => ['tag' => 'blue']];
$save = ['name'=>'save'] + $input;
$provider->scopes = ['list'];
check(array_column(rpc($server, 'tools/list')['result']['tools'], 'name') === ['inspect'], 'Scope-filtered list');
try {
    rpc($server, 'tools/call', $save);
    throw new LogicException('Direct scope enforcement');
} catch (ScopeRequired $denied) {
    check($denied->scopes === ['list', 'edit'], 'All required scopes');
}
$provider->scopes = ['edit'];
check(rpc($server, 'tools/list')['result']['tools'] === [], 'Every scope is required');
$provider->scopes = ['list', 'edit'];
check(count(rpc($server, 'tools/list')['result']['tools']) === 2, 'Authorized list');
$policyOn = false;
check(rpc($server, 'tools/call', $save) === rpc($server, 'tools/call', ['name'=>'missing']), 'Recheck host policy');
$policyOn = true;
$provider->active = false;
rejects(UnexpectedValueException::class, fn() => rpc($server, 'tools/call', $save));
$provider->active = true;
check(rpc($server, 'tools/call', ['name'=>'inspect'] + $input)['result']['content'][0]['text'] === 'preview blue',
    'Read-only preview');
check(rpc($server, 'tools/call', $save)['result']['isError'] === true && $changes === 0, 'No implicit approval');
$store->permit = ['issuer','gallery','first','save','{"tag":"blue"}',1];
check(rpc($server, 'tools/call', $save)['result']['isError'] && $changes === 0, 'Expired approval');
$store->expiresAt = time() + 60;
$store->revision = 2;
check(rpc($server, 'tools/call', $save)['result']['isError'] && $changes === 0, 'Changed state');
$store->revision = 1;
foreach ([['tag'=>1], ['tag'=>'blue', 'confirm'=>true], ['tag'=>'red']] as $args) {
    check(rpc($server, 'tools/call', ['name'=>'save','arguments'=>$args])['result']['isError'], 'Invalid or changed input');
}
check(rpc($server, 'tools/call', $save, 'other')['result']['isError'] && $changes === 0, 'Actor binding');
check($server->handle('{"jsonrpc":"2.0","method":"tools/call","params":{"name":"save","arguments":{"tag":"blue"}}}', $auth)
    === null && $changes === 0, 'A notification cannot consume approval');
check(rpc($server, 'tools/call', $save)['result']['content'][0]['text'] === 'saved blue', 'Approved call');
check(rpc($server, 'tools/call', $save)['result']['isError'] && $changes === 1, 'No duplicate submission');
$provider->scopes = ['list', 'Edit'];
rejects(ScopeRequired::class, fn() => rpc($server, 'tools/call', $save));
$provider->scopes = ['list', 'edit'];

$second = new class implements TokenVerifier {
    public function verify(#[SensitiveParameter] string $token): ?AccessGrant
    {
        return $token === 'reader' ? new AccessGrant('archive-id', 'archive', 'visitor', time()+300, ['browse']) : null;
    }
};
$browse = new Tool('inspect', 'Read tag', $schema, ['browse'], $policy, $validate,
    static fn(AccessGrant $grant, stdClass $args): string => 'archive ' . $args->tag, readOnly: true);
$modern = new ToolServer('archive', '2', Protocol::Modern, new OAuthResource('archive-id', 'archive', $second), [$browse]);
$meta = ['_meta'=>[
    'io.modelcontextprotocol/protocolVersion'=>'2026-07-28',
    'io.modelcontextprotocol/clientInfo'=>['name'=>'reader','version'=>'1'],
    'io.modelcontextprotocol/clientCapabilities'=>(object) [],
]];
rejects(UnexpectedValueException::class, fn() => rpc($modern, 'server/discover', $meta));
$discover = rpc($modern, 'server/discover', $meta, 'reader')['result'];
check($discover['resultType'] === 'complete' && $discover['supportedVersions'] === ['2026-07-28']
    && $discover['_meta']['io.modelcontextprotocol/serverInfo']['name'] === 'archive', 'Modern discovery');
check(rpc($modern, 'tools/list', [], 'reader')['error']['code'] === -32602, 'Required request metadata');
$wrong = $meta;
$wrong['_meta']['io.modelcontextprotocol/protocolVersion'] = '2099-01-01';
$versionError = rpc($modern, 'tools/list', $wrong, 'reader')['error'];
check($versionError['code'] === -32022 && $versionError['data']['supported'] === ['2026-07-28'], 'Unsupported version');
unset($meta['_meta']['io.modelcontextprotocol/clientInfo']);
$reply = rpc($modern, 'tools/call', $meta + ['name'=>'inspect'] + $input, 'reader')['result'];
check($reply['resultType'] === 'complete' && $reply['content'][0]['text'] === 'archive blue',
    'Inline call without optional client info');
$badMeta = $meta;
$badMeta['_meta']['io.modelcontextprotocol/clientCapabilities'] = [];
check(rpc($modern, 'tools/list', $badMeta, 'reader')['error']['code'] === -32602, 'Invalid capabilities');
check(rpc($modern, 'tools/call', $meta + $save, 'reader')['error']['code'] === -32602, 'Separate registries');
check(rpc($server, 'tools/list', $meta)['error']['code'] === -32602, 'No implicit protocol switch');
check(rpc($modern, 'tools/list', $meta + ['cursor'=>'unused'], 'reader')['error']['code'] === -32602, 'No cursor loops');
check(rpc($server, 'tools/call', ['name'=>'save', 'arguments'=>[]])['error']['code'] === -32602, 'Object only');
rejects(InvalidArgumentException::class, fn() => new ToolServer('dup', '1', Protocol::Legacy, $resource, [$preview, $preview]));
foreach ([['bad name', ['list'], true], ['bad', [], true], ['bad', ['list'], false]] as [$name,$scopes,$read]) {
    rejects(InvalidArgumentException::class, fn() => new Tool($name, 'd', $schema, $scopes, $policy, $validate,
        static fn(): string => 'ok', readOnly: $read));
}
$throws = static fn() => throw new RuntimeException('private-text');
$broken = new Tool('broken', 'Fault', $schema, ['list'], $policy, $validate, $throws, readOnly: true);
$hidden = new Tool('hidden', 'Fault', $schema, ['list'], $throws, $validate, $throws, readOnly: true);
$faults = new ToolServer('example', '1', Protocol::Legacy, $resource, [$hidden, $broken]);
check(array_column(rpc($faults, 'tools/list')['result']['tools'], 'name') === ['broken'], 'Policy failure');
check(rpc($faults, 'tools/call', ['name'=>'broken'] + $input)['result']['isError'], 'Safe tool failure');
echo "MCP discovery, access, approval and dispatch OK\n";
