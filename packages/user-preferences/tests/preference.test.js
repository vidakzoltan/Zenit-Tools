// Standalone browser-state adapter, exercised without a real browser profile.
const assert = require('node:assert/strict');
const test = require('node:test');
const { preference } = require('../src/preference.js');

function memory() {
    const data = new Map();
    return {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
        removeItem: key => data.delete(key)};
}
test('legacy keys, typed reads, per-user scope and deletion', () => {
    const db = memory();
    const a = preference(() => db, 'one:size');
    const b = preference(() => db, 'two:size');
    db.setItem('one:size', '4');
    assert.equal(a.read(0, Number), 4);
    assert.equal(b.read(0, Number), 0);
    assert.equal(a.write(''), true);
    assert.equal(a.read('missing'), '');
    assert.equal(b.write('ok'), true);
    assert.equal(a.remove(), true);
    assert.equal(a.read('none'), 'none');
    assert.equal(b.read(null), 'ok');
    assert.throws(() => preference(() => db, ' '), TypeError);
    assert.equal(b.write(null), false);
    assert.equal(b.read(null), 'ok');
});
test('blocked getter, quota, corrupted JSON and non-string values', () => {
    const fail = () => { throw new Error('unavailable'); };
    for (const get of [fail, () => null, () => ({ getItem: fail, setItem: fail, removeItem: fail })]) {
        const option = preference(get, 'sample');
        assert.equal(option.read(9), 9);
        assert.equal(option.write('1'), false);
        assert.equal(option.remove(), false);
    }
    const option = preference(memoryOnce(), 'mode');
    function memoryOnce() { const db = memory(); return () => db; }
    option.write('{');
    assert.equal(option.read(5, JSON.parse), 5);
    assert.equal(preference(() => ({getItem: () => 6}), 'mode').read('safe'), 'safe');
});
