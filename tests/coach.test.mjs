// The coach's server function, with Cloudflare replaced by a fake. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../api/coach.js';

const realFetch = globalThis.fetch;
let sent;
const fake = (make) => { globalThis.fetch = async (url, init) => { sent = { url: String(url), body: JSON.parse(init.body), headers: init.headers }; return make(); }; };
const sse = (words) => new Response(words.map((w) => `data: ${JSON.stringify({ choices: [{ delta: { content: w } }] })}\n\n`).join('') + 'data: [DONE]\n\n');
const ask = (body, headers = {}) => POST(new Request('https://easyfit.test/api/coach', { method: 'POST', headers: { host: 'easyfit.test', origin: 'https://easyfit.test', ...headers }, body: JSON.stringify(body) }));
const good = { messages: [{ role: 'user', content: 'The chest press is busy' }], context: { machines: ['Chest press', 'Wall push-up', 'Made up machine'], maxKg: 7 } };

test.beforeEach(() => { sent = null; process.env.CLOUDFLARE_ACCOUNT_ID = 'acc'; process.env.CLOUDFLARE_API_TOKEN = 'tok'; delete process.env.SUPABASE_URL; delete process.env.SUPABASE_ANON_KEY; });
test.after(() => { globalThis.fetch = realFetch; });

test('says when the keys are missing', async () => {
  delete process.env.CLOUDFLARE_API_TOKEN;
  const r = await ask(good);
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, 'not_set_up');
});

test('streams the words, and only gives the AI the safe list', async () => {
  fake(() => sse(['Try the wall push-up.', '\nSWAP: Wall push-up']));
  const r = await ask(good);
  assert.equal(await r.text(), 'Try the wall push-up.\nSWAP: Wall push-up');
  assert.equal(sent.url, 'https://api.cloudflare.com/client/v4/accounts/acc/ai/v1/chat/completions');
  const system = sent.body.messages[0].content;
  assert.match(system, /from this list: Chest press, Wall push-up\./);
  assert.match(system, /Never name a weight in kg/);
  assert.doesNotMatch(system, /\b7 kg/); // the weight limit can come from a doctor's report: it stays on the phone
  assert.doesNotMatch(system, /Leg press|Made up/);
});

test('no safe list, another website, or no login: no answer', async () => {
  fake(() => sse(['no']));
  assert.equal((await ask({ messages: good.messages })).status, 400);
  assert.equal((await ask(good, { origin: 'https://evil.test' })).status, 403);
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'sb_publishable_x';
  assert.equal((await ask(good)).status, 401);
  assert.equal(sent, null);
});

test('today\'s free messages are used up', async () => {
  fake(() => new Response('{"errors":[{"message":"you have used up your daily free allocation of 10,000 neurons"}]}', { status: 429 }));
  assert.equal((await (await ask(good)).json()).error, 'daily_limit');
  fake(() => new Response('{}', { status: 429 }));
  assert.equal((await (await ask(good)).json()).error, 'busy');
});

test('a wrong key or account is said clearly, and a copied space does no harm', async () => {
  const say = async (body, status) => { fake(() => new Response(body, { status })); return (await (await ask(good)).json()).error; };
  assert.equal(await say('{"errors":[{"code":10000,"message":"Authentication error"}]}', 401), 'ai_key');
  assert.equal(await say('{"errors":[{"code":7003,"message":"Could not route"}]}', 404), 'ai_account');
  assert.equal(await say('{}', 500), 'failed');
  process.env.CLOUDFLARE_ACCOUNT_ID = ' acc\n'; process.env.CLOUDFLARE_API_TOKEN = 'tok ';
  fake(() => sse(['Hi']));
  assert.equal(await (await ask(good)).text(), 'Hi');
  assert.match(sent.url, /accounts\/acc\/ai/); assert.equal(sent.headers.authorization, 'Bearer tok');
});
