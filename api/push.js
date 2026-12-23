// Vercel server function: sends the workout reminders that arrive when EasyFit is closed (Web Push, no library).
// Set PUSH_KEY in Vercel. "npm run push-setup" makes it.
//
// GET  /api/push → { key }: the public key a phone needs to turn reminders on, or {} when not set up.
// POST /api/push { endpoints: [...] } → only Supabase's timer calls this (tools/reminders.sql), with a secret made from PUSH_KEY.
//   The push has no content: the phone writes the text itself, so nothing about the person passes through here.
import { createECDH, createHash, createPrivateKey, sign, timingSafeEqual } from 'node:crypto';

const PUSH_SERVICES = /^([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const b64 = (x) => Buffer.from(x).toString('base64url');

export function publicKey(key) {
  const e = createECDH('prime256v1');
  e.setPrivateKey(Buffer.from(key.trim(), 'base64url'));
  return e.getPublicKey();
}
export const secretFor = (key) => createHash('sha256').update('easyfit-reminders:' + key.trim()).digest('hex');
/** Only real push services, so nobody can make this server call another address. */
export function allowed(endpoint) {
  try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.port && !u.username && PUSH_SERVICES.test(u.hostname); } catch { return false; }
}
/** The signed header that proves the push comes from EasyFit (VAPID, RFC 8292). */
export function vapid(key, endpoint, site, now = Date.now()) {
  const pub = publicKey(key);
  const pk = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: key.trim(), x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33)) } });
  const body = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: site }));
  return `vapid t=${body}.${b64(sign('sha256', Buffer.from(body), { key: pk, dsaEncoding: 'ieee-p1363' }))}, k=${b64(pub)}`;
}

export function GET() {
  const key = process.env.PUSH_KEY;
  try { return json(key ? { key: b64(publicKey(key)) } : {}); } catch { return json({}); }
}

export async function POST(request) {
  const key = process.env.PUSH_KEY;
  if (!key) return json({ error: 'not_set_up' }, 503);
  const given = createHash('sha256').update(request.headers.get('authorization') || '').digest();
  if (!timingSafeEqual(given, createHash('sha256').update('Bearer ' + secretFor(key)).digest())) return json({ error: 'not_allowed' }, 401);
  let list;
  try { list = (await request.json()).endpoints; } catch { /* handled below */ }
  if (!Array.isArray(list)) return json({ error: 'bad_request' }, 400);
  const site = new URL(request.url).origin;
  const done = await Promise.allSettled(list.filter(allowed).slice(0, 500).map((endpoint) =>
    // An hour late is too late for a reminder.
    fetch(endpoint, { method: 'POST', headers: { authorization: vapid(key, endpoint, site), ttl: '3600', urgency: 'high' }, redirect: 'error', signal: AbortSignal.timeout(8000) })));
  const status = {};
  for (const d of done) { const s = d.status === 'fulfilled' ? d.value.status : 'failed'; status[s] = (status[s] || 0) + 1; }
  return json({ status });
}
