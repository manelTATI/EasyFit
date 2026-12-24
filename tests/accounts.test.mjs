// Accounts, with a fake Supabase and a fake phone. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';
import '../accounts.js';
import { readKeys } from '../api/_supabase.js';
import { GET } from '../api/config.js';
import { POST } from '../api/coach.js';
import { fakeSupabase } from './fake-supabase.mjs';

const P = globalThis.EasyPlan, { create, say } = globalThis.EasyAccounts;
const jwt = (role) => ['e30', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'x'].join('.');
const URL1 = 'https://abcdefghijklmnopqrst.supabase.co', PUB = 'sb_publishable_test';

/** One phone: its storage, its internet, and a server that answers /api/config. */
function phone({ supabase = fakeSupabase(), store = new Map(), config = { url: URL1, anon: PUB } } = {}) {
  const p = { supabase, store, config, online: true, clock: Date.now(), events: [] };
  const env = {
    plan: P, now: () => p.clock,
    store: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { if (p.full) throw new Error('quota'); store.set(k, v); }, removeItem: (k) => store.delete(k) },
    fetch: async (u, o) => {
      if (!p.online) throw new TypeError('Failed to fetch');
      if (u === 'api/config') return new Response(JSON.stringify(p.config));
      if (supabase.mode === 'gone') throw new TypeError('Failed to fetch');
      return supabase.handle(new Request(u, o));
    },
    onLeave: (t) => p.events.push('leave'), onEnter: () => p.events.push('enter'), onExpire: () => p.events.push('expire'),
  };
  p.open = () => (p.A = create(env));
  p.put = (kind, who, v) => store.set(`easyfit-${kind}:${who}`, JSON.stringify(v));
  p.get = (kind, who) => JSON.parse(store.get(`easyfit-${kind}:${who}`) ?? 'null');
  p.open();
  return p;
}
const code = (c) => (e) => e.code === c;
const later = (p) => { p.clock += 2 * 3600 * 1000; };

// ---- Keys in Vercel ----
test('the keys: small copy mistakes are forgiven', () => {
  const ok = { url: URL1, anon: PUB };
  for (const url of [URL1, URL1 + '/', URL1 + '/rest/v1/', ` "${URL1}" \n`, 'abcdefghijklmnopqrst.supabase.co', 'https://supabase.com/dashboard/project/abcdefghijklmnopqrst/settings/api-keys'])
    assert.deepEqual(readKeys({ SUPABASE_URL: url, SUPABASE_ANON_KEY: PUB }), ok, url);
  assert.deepEqual(readKeys({ SUPABASE_URL: URL1, SUPABASE_PUBLISHABLE_KEY: `'${PUB}' ` }), ok);
  assert.deepEqual(readKeys({ SUPABASE_URL: URL1, SUPABASE_ANON_KEY: jwt('anon') }), { url: URL1, anon: jwt('anon') });
});
test('the keys: missing, wrong or secret', async () => {
  assert.deepEqual(readKeys({}), {});
  assert.deepEqual(readKeys({ SUPABASE_URL: URL1 }), { problem: 'missing_key' });
  assert.deepEqual(readKeys({ SUPABASE_ANON_KEY: PUB }), { problem: 'missing_url' });
  assert.deepEqual(readKeys({ SUPABASE_URL: 'hello', SUPABASE_ANON_KEY: PUB }), { problem: 'wrong_url' });
  assert.deepEqual(readKeys({ SUPABASE_URL: URL1, SUPABASE_ANON_KEY: 'sbp_1234' }), { problem: 'wrong_key' });
  const secret = [
    { SUPABASE_URL: URL1, SUPABASE_ANON_KEY: 'sb_secret_abc' }, { SUPABASE_URL: URL1, SUPABASE_ANON_KEY: `"${jwt('service_role')}"` },
    { SUPABASE_URL: URL1, SUPABASE_ANON_KEY: PUB, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }, { SUPABASE_URL: 'sb_secret_abc' }, { SUPABASE_ANON_KEY: 'sb_secret_abc' },
  ];
  for (const env of secret) {
    assert.deepEqual(readKeys(env), { problem: 'secret_key' });
    Object.assign(process.env, env);
    assert.equal(await GET().text(), '{"problem":"secret_key"}');
    for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY']) delete process.env[k];
  }
  assert.equal(await GET().text(), '{}');
});

// ---- Login ----
test('sign up, log out, log in; the public key is never sent as a login', async () => {
  const p = phone();
  await p.A.signUp(' Sam@Example.com ', 'secret1');
  assert.equal(p.A.auth.session.email, 'sam@example.com');
  p.A.logOut();
  assert.equal(p.A.auth.session, null);
  assert.doesNotMatch(p.store.get('easyfit-auth'), /sam/); // the next person does not see the email
  await assert.rejects(p.A.logIn('sam@example.com', 'wrong12'), code('invalid_credentials'));
  await p.A.logIn('sam@example.com', 'secret1');
  assert.ok(p.supabase.log.every((l) => l.apikey === PUB && !l.bearer.startsWith('sb_')));
  assert.equal(p.open().auth.session.email, 'sam@example.com'); // still logged in after closing the app
});
test('email already used: the right password logs in, a wrong one explains', async () => {
  const p = phone();
  p.supabase.users.set('sam@example.com', 'secret1');
  await assert.rejects(p.A.signUp('sam@example.com', 'other12'), code('user_already_exists'));
  await p.A.signUp('sam@example.com', 'secret1');
  assert.ok(p.A.auth.session);
});
test('new accounts closed: people who have one still get in', async () => {
  const p = phone(); p.supabase.closed = true; p.supabase.users.set('sam@example.com', 'secret1');
  await assert.rejects(p.A.signUp('new@example.com', 'secret1'), code('signup_disabled'));
  await p.A.signUp('sam@example.com', 'secret1');
  assert.match(say({ code: 'signup_disabled' }), /Ask the app owner to add you/);
});
test('accounts off, half set up, paused, too many tries and no internet are different things', async () => {
  const from = async (set) => { const p = phone(); set(p); return p.A.logIn('a@b.co', 'secret1').then(() => '', (e) => e.code); };
  assert.equal(await from((p) => { p.config = {}; }), 'not_set_up');
  assert.equal(await from((p) => { p.config = { problem: 'secret_key' }; }), 'secret_key');
  assert.equal(await from((p) => { p.online = false; }), 'offline');
  assert.equal(await from((p) => { p.supabase.mode = 'paused'; }), 'down');
  assert.equal(await from((p) => { p.supabase.mode = 'gone'; }), 'down');
  assert.equal(await from((p) => { p.supabase.key = 'other'; }), 'bad_key');
  assert.equal(await from((p) => { p.supabase.handle = async () => new Response('{}', { status: 429 }); }), 'over_request_rate_limit');
  assert.match(say({ code: 'secret_key' }), /^The wrong key is in Vercel\. Use the publishable key, and replace the secret one in Supabase\.$/);
  assert.match(say({ code: 'down' }), /^The account service is not answering\. The app owner can open supabase\.com/);
});
test('forgot password, and change password', async () => {
  const p = phone(); p.supabase.users.set('sam@example.com', 'secret1');
  await p.A.sendReset('sam@example.com', 'https://easyfit.test/');
  await assert.rejects(p.A.useCode('sam@example.com', '000000'), code('otp_expired'));
  await p.A.useCode('sam@example.com', '123456');
  await p.A.newPassword('secret2');
  await assert.rejects(p.A.changePassword('secret1', 'secret3'), code('wrong_current'));
  await assert.rejects(p.A.changePassword('secret2', 'secret2'), code('same_password'));
  await p.A.changePassword('secret2', 'secret3');
  assert.equal(p.supabase.users.get('sam@example.com'), 'secret3');
  p.supabase.emailFails = true;
  await assert.rejects(p.A.sendReset('sam@example.com', 'x'), (e) => /Ask the app owner/.test(say(e)));
});

// ---- A login that runs out ----
test('the coach and the reminders share one renewal', async () => {
  const p = phone(); await p.A.signUp('sam@example.com', 'secret1'); later(p); p.supabase.log.length = 0;
  const t = await Promise.all([p.A.token(), p.A.token(), p.A.token(true)]);
  assert.equal(p.supabase.log.length, 1);
  assert.ok(t[0] && t[0] === t[1] && t[1] === t[2]);
  assert.deepEqual(p.events, ['enter']); // the screen does not start again
});
test('an expired login keeps the email and the data', async () => {
  const p = phone(); await p.A.signUp('sam@example.com', 'secret1');
  p.put('training', 'sam@example.com', { log: [] }); p.supabase.end('sam@example.com'); later(p);
  assert.equal(await p.A.token(), null);
  assert.equal(p.A.auth.session, null);
  assert.equal(p.A.auth.expired, 'sam@example.com');
  assert.deepEqual(p.events, ['enter', 'expire']);
  assert.ok(p.get('training', 'sam@example.com'));
  assert.equal(p.open().auth.lastEmail, 'sam@example.com');
});
test('no internet, a pause or a wrong key does not log anyone out', async () => {
  for (const [set, why] of [[(p) => { p.online = false; }, 'offline'], [(p) => { p.supabase.mode = 'paused'; }, 'down'], [(p) => { p.supabase.key = 'new'; }, 'bad_key']]) {
    const p = phone(); await p.A.signUp('sam@example.com', 'secret1'); later(p); set(p);
    assert.equal(await p.A.token(), null);
    assert.equal(p.A.why, why);
    assert.ok(p.A.auth.session);
  }
});
test('a renewal that ends after logging out does not log in again', async () => {
  const p = phone(); await p.A.signUp('sam@example.com', 'secret1'); later(p);
  const t = p.A.token(); p.A.logOut();
  assert.equal(await t, null);
  assert.equal(p.A.auth.session, null);
});
test('a login renewed in another tab is used here too', async () => {
  const p = phone(); await p.A.signUp('sam@example.com', 'secret1'); later(p);
  const first = p.A, second = p.open();
  const t = await second.token();
  assert.equal(await first.token(), t);
});

// ---- Several people, one phone ----
const knee = { goal: 'build', weight: 80, height: 180, age: 40, exp: 'some', stops: [], stopsAnswered: true, surgery: 'yes', surgeries: [{ area: 'knee', date: '2026-06-24', cleared: 'yes' }], pain: 'no', pains: [], limitKg: 10, report: { avoid: ['overhead'] }, weights: [{ d: '2026-12-01', kg: 80 }] };
const fine = { ...knee, surgery: 'no', surgeries: [], limitKg: 20, report: { avoid: [] }, weights: [{ d: '2026-12-02', kg: 60 }] };
test('A used the app without an account, B makes one: nothing moves without an answer', async () => {
  const p = phone(); p.A.stayLocal(); p.put('health', 'phone', knee); p.put('training', 'phone', { log: [{ date: '2026-12-01', items: [] }] });
  const before = new Map(p.store);
  await p.A.signUp('b@example.com', 'secret1');
  assert.equal(p.A.auth.ask, true);
  assert.equal(p.get('health', 'b@example.com'), null);
  assert.equal(p.open().auth.ask, true); // closing the app is not an answer
  assert.equal(p.A.answer(false), true);
  assert.equal(p.get('health', 'b@example.com'), null);
  assert.equal(p.store.get('easyfit-health:phone'), before.get('easyfit-health:phone'));
  p.A.logOut(); await p.A.logIn('b@example.com', 'secret1');
  assert.equal(p.A.auth.ask, true); // asked again: it is still there
});
test('"Yes" moves everything', async () => {
  const p = phone(); p.put('health', 'phone', knee); p.put('schedule', 'phone', { days: [true, false, false, false, false, false, false], time: '07:30', lead: 15 });
  await p.A.signUp('a@example.com', 'secret1');
  assert.equal(p.A.answer(true), true);
  assert.deepEqual(p.get('health', 'a@example.com'), knee);
  assert.equal(p.get('schedule', 'a@example.com').time, '07:30');
  assert.equal(p.A.guestHas(), false);
});
test('a full phone: nothing is lost', async () => {
  const p = phone(); p.put('health', 'phone', knee); await p.A.signUp('a@example.com', 'secret1');
  p.full = true;
  assert.equal(p.A.answer(true), false);
  assert.deepEqual(p.get('health', 'phone'), knee);
  assert.equal(p.A.auth.ask, true);
});
test('nothing on the phone: no question. Another person after an expired login: the first one\'s reminders stop', async () => {
  const p = phone(); await p.A.signUp('a@example.com', 'secret1');
  assert.equal(p.A.auth.ask, false);
  p.supabase.end('a@example.com'); later(p); await p.A.token();
  await p.A.signUp('b@example.com', 'secret1');
  assert.deepEqual(p.events, ['enter', 'expire', 'leave', 'enter']);
});
test('two check-ups become one: the stricter limits stay, and no workout is lost', () => {
  for (const [a, b] of [[knee, fine], [fine, knee]]) {
    const h = P.join({ health: a, training: null }, { health: b, training: null }).health, c = P.check(h, new Date('2026-12-24T12:00:00'));
    assert.equal(c.maxKg, 10);
    assert.equal(c.caps.knee, 1);
    assert.ok(c.moves.overhead);
    assert.equal(h.weights.length, 2);
  }
  const cleared = (x, y) => P.join({ health: { ...knee, surgeries: [x] } }, { health: { ...knee, surgeries: [y] } }).health.surgeries;
  assert.deepEqual(cleared({ area: 'knee', date: '2020-01-01', cleared: 'yes' }, { area: 'knee', date: '2026-12-01', cleared: 'no' }), [{ area: 'knee', date: '2026-12-01', cleared: 'no' }]);
  assert.equal(P.missing(P.join({ health: knee }, { health: { ...knee, surgeries: [{ area: 'knee', date: '', cleared: '' }] } }).health), 'cleared');
  const t = P.join({ training: { log: [{ date: '2026-12-02' }], lift: { 'leg-press': 15 }, hurt: {} } }, { training: { log: [{ date: '2026-12-01' }], lift: { 'leg-press': 10 }, hurt: { 'chest-fly': '2026-12-01' } } }).training;
  assert.deepEqual(t.log.map((l) => l.date), ['2026-12-01', '2026-12-02']);
  assert.equal(t.lift['leg-press'], 10);
  assert.ok(t.hurt['chest-fly']);
});
test('the old schedule, one for the whole phone, goes to the person who used the app', () => {
  const old = JSON.stringify({ days: [true, true, false, false, false, false, false], time: '19:00', lead: 60, saved: true });
  let p = phone({ store: new Map([['easyfit-schedule', old], ['easyfit-auth', '{"localOnly":true}']]) });
  assert.equal(p.get('schedule', 'phone').time, '19:00');
  assert.ok(!p.store.has('easyfit-schedule'));
  assert.ok(!p.A.auth.ask);
  p = phone({ store: new Map([['easyfit-schedule', old], ['easyfit-auth', '{"session":{"email":"a@b.co","exp":0}}']]) });
  assert.equal(p.A.auth.ask, true); // logged in: the same question
});

// ---- The coach ----
test('the coach: strangers are out as soon as the keys are in Vercel', async () => {
  const real = globalThis.fetch, supabase = fakeSupabase(); let ai = 0;
  Object.assign(process.env, { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_API_TOKEN: 'tok', SUPABASE_URL: URL1 + '/', SUPABASE_PUBLISHABLE_KEY: PUB });
  globalThis.fetch = async (u, o) => String(u).startsWith(URL1) ? supabase.handle(new Request(u, o)) : (ai++, new Response('data: [DONE]\n\n'));
  const ask = async (token) => { const r = await POST(new Request('https://easyfit.test/api/coach', { method: 'POST', headers: token ? { authorization: 'Bearer ' + token } : {}, body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }], context: { machines: ['Chest press'] } }) })); return r.ok ? 'ok' : (await r.json()).error; };
  try {
    supabase.users.set('a@b.co', 'secret1');
    const login = await (await supabase.handle(new Request(URL1 + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: PUB }, body: '{"email":"a@b.co","password":"secret1"}' }))).json();
    assert.equal(await ask(), 'not_logged_in');
    assert.equal(await ask('made-up'), 'not_logged_in');
    assert.equal(await ask(PUB), 'not_logged_in');
    assert.equal(ai, 0);
    assert.equal(await ask(login.access_token), 'ok');
    supabase.mode = 'paused'; assert.equal(await ask(login.access_token), 'accounts_down');
    process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_secret_abc'; assert.equal(await ask(login.access_token), 'accounts_problem');
    assert.equal(ai, 1);
  } finally { globalThis.fetch = real; delete process.env.SUPABASE_URL; delete process.env.SUPABASE_PUBLISHABLE_KEY; }
});
