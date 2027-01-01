<?php
// A gyengén típusos hívó hibás bemenete sem válhat érvényes azonosítóvá.
use ZenitTools\Authorization\PermissionGate as Gate;

require_once __DIR__ . '/../src/PermissionGate.php';

function checkDecision(bool $actual, bool $expected, string $case): void
{
    if ($actual !== $expected) {
        throw new RuntimeException($case);
    }
}

$archive = [
    'collection' => ['view' => ['reader', 'editor'], 'publish' => ['editor']],
    'catalog' => ['view' => ['curator']],
];
checkDecision(Gate::can('reader', 'view', 'collection', $archive), true, 'explicit grant');
checkDecision(Gate::can('editor', 'view', 'collection', $archive), true, 'second grant');
checkDecision(Gate::can('editor', 'publish', 'collection', $archive), true, 'single grant');
checkDecision(Gate::can('reader', 'publish', 'collection', $archive), false, 'different action');
checkDecision(Gate::can('reader', 'view', 'catalog', $archive), false, 'different resource');
checkDecision(Gate::can('reader', 'delete', 'collection', $archive), false, 'unknown action');
checkDecision(Gate::can('reader', 'view', 'poster', $archive), false, 'unknown resource');
checkDecision(Gate::can('owner', 'view', 'collection', $archive), false, 'no hierarchy');
checkDecision(Gate::can('Reader', 'view', 'collection', $archive), false, 'exact role');
checkDecision(Gate::can('reader', 'View', 'collection', $archive), false, 'exact action');
checkDecision(Gate::can('reader', 'view', 'Collection', $archive), false, 'exact resource');

// Másik alkalmazás, külön jogosultságok és változó szabályok.
$studio = ['collection' => ['view' => ['reviewer']], 'room:2' => ['plan.edit' => ['shift-lead_2']]];
checkDecision(Gate::can('reader', 'view', 'collection', $studio), false, 'policy isolation');
checkDecision(Gate::can('shift-lead_2', 'plan.edit', 'room:2', $studio), true, 'literal codes');
$studio['room:2']['archive'] = ['shift-lead_2', false];
$studio['storage'] = null;
checkDecision(Gate::can('shift-lead_2', 'plan.edit', 'room:2', $studio), true, 'ignore unrelated rules');
checkDecision(Gate::can('shift-lead_2', 'archive', 'room:2', $studio), false, 'deny selected invalid rule');
unset($archive['collection']['view']);
checkDecision(Gate::can('reader', 'view', 'collection', $archive), false, 'revocation');

$object = new class {
    public function __toString(): string { throw new RuntimeException('Unexpected conversion'); }
};
$badCodes = [null, true, false, 1, 1.0, [], $object, '', '0', ' reader', 'reader ', 'a b',
             "a\n", "a\0b", '*', 'reader*', 'a,b', 'a/b'];
foreach ($badCodes as $i => $value) {
    $policy = ['room' => ['open' => ['reader']]];
    checkDecision(Gate::can($value, 'open', 'room', $policy), false, "role $i");
    checkDecision(Gate::can('reader', $value, 'room', $policy), false, "action $i");
    checkDecision(Gate::can('reader', 'open', $value, $policy), false, "resource $i");
    $policy['room']['open'][] = $value;
    checkDecision(Gate::can('reader', 'open', 'room', $policy), false, "invalid trailing role $i");
    if (is_string($value)) {
        checkDecision(Gate::can('reader', $value, 'room', ['room' => [$value => ['reader']]]),
            false, "invalid action key $i");
        checkDecision(Gate::can('reader', 'open', $value, [$value => ['open' => ['reader']]]),
            false, "invalid resource key $i");
    }
}
foreach ([null, 'reader', true, 1, [], $object, ['roles' => ['reader']], [1 => 'reader'],
          ['reader', 2 => 'editor'], ['reader' => true]] as $i => $bad) {
    checkDecision(Gate::can('reader', 'open', 'room', $bad), false, "bad policy $i");
    checkDecision(Gate::can('reader', 'open', 'room', ['room' => $bad]), false, "bad actions $i");
    checkDecision(Gate::can('reader', 'open', 'room', ['room' => ['open' => $bad]]),
        false, "bad grant list $i");
}

echo "STD-006 authorization OK\n";
