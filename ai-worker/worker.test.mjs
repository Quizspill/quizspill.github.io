// Tests for the AI helper Worker. Run: node --test ai-worker/
// Uses a made-up signing key, a fake Firestore profile and a fake AI, so nothing real is contacted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.js';

const PROJECT = 'classquiz-646fe', ORIGIN = 'https://quizspill.github.io';
const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pub = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
const b64 = b => Buffer.from(b).toString('base64url');
async function token(claims = {}, { kid = 'k1', key = pair.privateKey } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const body = b64(JSON.stringify({ aud: PROJECT, iss: 'https://securetoken.google.com/' + PROJECT, sub: 'teacher1', iat: now - 10, auth_time: now - 10, exp: now + 3600, ...claims }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(head + '.' + body));
  return head + '.' + body + '.' + b64(sig);
}
const roles = { teacher1: 'teacher', student1: 'student' };
globalThis.fetch = async url => {
  url = String(url);
  if (url.includes('securetoken@system')) return new Response(JSON.stringify({ keys: [pub] }), { headers: { 'Cache-Control': 'max-age=600' } });
  const m = /documents\/users\/([^/?]+)/.exec(url);
  if (m) return roles[m[1]] ? new Response(JSON.stringify({ fields: { role: { stringValue: roles[m[1]] } } })) : new Response('{}', { status: 403 });
  throw new Error('unexpected fetch ' + url);
};
function env(over = {}) {
  const kv = new Map(), asked = [];
  return { asked, kv, AI: { run: async (model, input) => { asked.push({ model, input }); return { response: '{"questions":[]}' }; } },
    LIMITS: { get: async k => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } }, ...over };
}
const call = (e, { tok, origin = ORIGIN, prompt = 'Write a quiz about fractions', method = 'POST', path = '/chat' } = {}) =>
  worker.fetch(new Request('https://ai.example.workers.dev' + path, { method, headers: { Origin: origin, 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: method === 'POST' ? JSON.stringify({ prompt }) : undefined }), e);

test('a signed-in teacher gets an answer from the AI, and only the prompt is sent', async () => {
  const e = env(), r = await call(e, { tok: await token() });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { text: '{"questions":[]}' });
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.equal(e.asked.length, 1);
  assert.equal(e.asked[0].model, '@cf/meta/llama-3.3-70b-instruct-fp8-fast');
  assert.deepEqual(e.asked[0].input.messages, [{ role: 'user', content: 'Write a quiz about fractions' }]);
});

test('no token, a forged token, an expired token or another project: refused before the AI', async () => {
  const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const e = env();
  for (const tok of [null, 'not.a.token', await token({}, { key: other.privateKey }), await token({ exp: Math.floor(Date.now() / 1000) - 5 }),
    await token({ aud: 'someone-else' }), await token({}, { kid: 'unknown' })]) {
    const r = await call(e, { tok });
    assert.equal(r.status, 401, String(tok).slice(0, 20));
  }
  assert.equal(e.asked.length, 0);
});

test('students and accounts without a profile cannot use it', async () => {
  const e = env();
  assert.equal((await call(e, { tok: await token({ sub: 'student1' }) })).status, 403);
  assert.equal((await call(e, { tok: await token({ sub: 'nobody' }) })).status, 403);
  assert.equal(e.asked.length, 0);
});

test('other websites are refused', async () => {
  const e = env(), r = await call(e, { tok: await token(), origin: 'https://evil.example' });
  assert.equal(r.status, 403);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal(e.asked.length, 0);
});

test('each teacher has a daily allowance; empty or huge prompts do not use it up', async () => {
  const e = env({ DAILY_LIMIT: '2' }), tok = await token();
  assert.equal((await call(e, { tok, prompt: '' })).status, 400);
  assert.equal((await call(e, { tok, prompt: 'x'.repeat(20000) })).status, 400);
  assert.equal((await call(e, { tok })).status, 200);
  assert.equal((await call(e, { tok })).status, 200);
  const r = await call(e, { tok });
  assert.equal(r.status, 429);
  assert.equal((await r.json()).error, 'teacher_limit');
});

test('when the free AI allowance runs out, the teacher is told it resets tomorrow', async () => {
  const e = env({ AI: { run: async () => { throw new Error('4006: you have used up your daily free allocation of 10,000 neurons'); } } });
  const r = await call(e, { tok: await token() });
  assert.equal(r.status, 429);
  assert.equal((await r.json()).error, 'daily_limit');
});

test('the browser pre-check (OPTIONS) and /ping work from QuizSpill', async () => {
  const e = env();
  assert.equal((await call(e, { method: 'OPTIONS' })).status, 204);
  assert.equal((await call(e, { method: 'GET', path: '/ping' })).status, 200);
});
