// Closed-app reminders: who may send, where to, and the signature. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createPublicKey, verify } from 'node:crypto';
import { GET, POST, allowed, secretFor, vapid } from '../api/push.js';

const e = createECDH('prime256v1'); e.generateKeys();
const KEY = Buffer.from(e.getPrivateKey('hex').padStart(64, '0'), 'hex').toString('base64url');
const APPLE = 'https://web.push.apple.com/abc';
const post = (auth, body) => POST(new Request('https://easyfit.test/api/push', { method: 'POST', headers: auth ? { authorization: auth } : {}, body: JSON.stringify(body) }));

test('not set up: no key, nothing sent', async () => {
  delete process.env.PUSH_KEY;
  assert.deepEqual(await GET().json(), {});
  assert.equal((await post('Bearer x', { endpoints: [] })).status, 503);
});
test('only real push services', () => {
  for (const u of [APPLE, 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(allowed(u), u);
  for (const u of ['http://web.push.apple.com/a', 'https://evil.com/push.apple.com', 'https://evilpush.apple.com.evil.com/', 'https://xpush.apple.com/', 'https://fcm.googleapis.com:8443/', 'https://a@fcm.googleapis.com/', 'https://169.254.169.254/', 'x', null]) assert.ok(!allowed(u), String(u));
});
test('only the timer can send, and the signature is right', async () => {
  process.env.PUSH_KEY = KEY;
  const real = globalThis.fetch, sent = [];
  globalThis.fetch = async (url, o) => { sent.push([url, o]); return new Response(null, { status: 201 }); };
  try {
    assert.equal((await post('', { endpoints: [APPLE] })).status, 401);
    assert.equal((await post('Bearer ' + KEY, { endpoints: [APPLE] })).status, 401);
    assert.equal(sent.length, 0);
    const ok = await post('Bearer ' + secretFor(KEY), { endpoints: [APPLE, 'https://evil.com/'] });
    assert.deepEqual(await ok.json(), { status: { 201: 1 } });
    assert.deepEqual(sent.map((s) => s[0]), [APPLE]);
  } finally { globalThis.fetch = real; delete process.env.PUSH_KEY; }
  const [, t, k] = vapid(KEY, APPLE, 'https://easyfit.test').match(/^vapid t=(.+), k=(.+)$/), [h, p, sig] = t.split('.'), raw = Buffer.from(k, 'base64url');
  const pub = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } });
  assert.ok(verify('sha256', Buffer.from(h + '.' + p), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.ok(claims.exp - Date.now() / 1000 < 86400);
});
