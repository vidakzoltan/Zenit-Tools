const assert = require('node:assert/strict');
const test = require('node:test');
const { readJson } = require('../src/browser-json-response.js');

const options = {
  invalidResponseMessage: 'Érvénytelen válasz.',
  unavailableMessage: 'A szolgáltatás átmenetileg nem érhető el.',
};

test('preserves successful JSON and the existing JSON error code', async () => {
  const data = { ok: true, data: { title: 'Example' } };
  assert.deepEqual(await readJson(Response.json(data), options), data);

  await assert.rejects(
    readJson(Response.json({ ok: false, error: 'SHARED_RECOMMENDATIONS_UNAVAILABLE' }, { status: 503 }), options),
    (error) => error.message === 'SHARED_RECOMMENDATIONS_UNAVAILABLE' && !error.isResponseFallback
  );
  await assert.rejects(
    readJson(new Response('{"error":"AUTH_REQUIRED"}', { status: 401, headers: { 'Content-Type': 'application/problem+json' } }), options),
    (error) => error.message === 'AUTH_REQUIRED' && !error.isResponseFallback
  );
});

test('plain text, HTML, and falsely labeled HTML 503 use the caller fallback', async () => {
  for (const [body, type] of [
    ['Service Unavailable', 'text/plain'],
    ['<html><body>private proxy detail</body></html>', 'text/html'],
    ['<html><body>private proxy detail</body></html>', 'application/json'],
    ['Service Unavailable', undefined],
  ]) {
    const headers = type ? { 'Content-Type': type } : {};
    const response = new Response(body, { status: 503, headers });
    await assert.rejects(readJson(response, options), (error) =>
      error.message === options.unavailableMessage && error.isResponseFallback === true
    );
  }
});

test('other unexpected responses use a safe generic fallback', async () => {
  for (const response of [
    new Response('<html>unexpected</html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
    new Response('bad json', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    Response.json({ ok: false }, { status: 500 }),
  ]) {
    await assert.rejects(readJson(response, options), (error) =>
      error.message === options.invalidResponseMessage && error.isResponseFallback === true
    );
  }
});
