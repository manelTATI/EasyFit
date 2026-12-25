// Vercel server function: EasyFit's AI coach, Google's open Gemma 4 model on Cloudflare Workers AI (free every day).
// The keys are read from CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN, set in Vercel only: never in the app or in git.
//
// POST /api/coach
//   { messages: [{ role: 'user' | 'assistant', content: string }],
//     context?: { goal?, muscles?, machines?: string[], plan?, now?, next? } }
//   → the reply as a plain text stream. When the coach suggests another exercise, its last line is "SWAP: <exercise>".
//     When the person wants more or less weight, it is "WEIGHT: <exercise> UP" or "DOWN": the app makes the numbers.
// machines is the list that is safe for this person: the app's own rules (plan.js) choose it, never the AI.
// Surgery, pain and check-up results are not part of this: the app keeps them on the phone.
// When accounts are set up (SUPABASE_URL and SUPABASE_ANON_KEY in Vercel), only logged-in people can use it,
// so strangers can't use up the free quota. Send the login as "Authorization: Bearer <token>".
// Errors: { error: 'rate_limit' | 'daily_limit' | 'not_logged_in' | 'accounts_down' | 'accounts_problem' | 'not_set_up' | 'bad_request' | 'busy' | 'ai_key' | 'ai_account' | 'failed' } with a status code.
import '../plan.js';
import { readKeys } from './_supabase.js';

// ---- Change the model here (list: https://developers.cloudflare.com/workers-ai/models/) ----
const MODEL = '@cf/google/gemma-4-26b-a4b-it';
// ------------------------------------------------------------------------------------------

const MAX_MESSAGES = 12;
const MAX_TEXT = 1000;
const NAMES = globalThis.EasyPlan.EX.map((e) => e.name);

const prompt = (machines) => `You are the coach inside EasyFit, a gym app.
- Answer in at most 4 short lines, or a numbered list of up to 4 short steps. Be friendly and clear.
- Plain text only: no headings, no tables, no bold, no emoji.
- Reply in the language the person writes in. Keep exercise names in English, as in the list.
- Only suggest exercises from this list: ${machines.join(', ')}. Never name any other exercise.
  If they ask for one that is not on the list, say it is not in their plan for now and offer one that is.
- If a machine is busy or the person wants another exercise, pick the best one from the list for the same muscles,
  say why in one line, and end your answer with a last line exactly like: SWAP: ${machines[0]}
- If the person clearly wants more or less weight on one exercise from the list, say in one short line that the app shows
  a card to change it, and end your answer with a last line exactly like: WEIGHT: ${machines[0]} UP
  or: WEIGHT: ${machines[0]} DOWN. Never write both a SWAP and a WEIGHT line.
- Never name a weight in kg or pounds, even if they ask for a number. If they ask how heavy to go, say to use the weight
  shown in their EasyFit workout, that it should feel steady with good form, and to go lighter if it does not.
  Never tell them to go above the weight EasyFit shows.
- Do not change the number of sets, days or rest in their plan. The app sets these.
- Only talk about training, machines, form, rest, routines, recovery and simple eating tips.
  For anything else, say you can only help with training.
- You are not a doctor. If they mention pain, an injury, a surgery, an illness or a pregnancy, give no exercise advice about it.
  Tell them to add it to the check-up in EasyFit and to ask their doctor or physio.
- If they feel sharp pain, dizziness or chest pain, tell them to stop now and get medical help.`;

// A light guard so one person can't use up the whole free quota. (Each server copy keeps its own count.)
const hits = new Map();
function tooMany(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 30;
}

/** '' for a logged-in EasyFit user, or the reason for no. Without accounts set up, everyone is let in (the limit above still applies). */
async function noEntry(request) {
  const keys = readKeys();
  if (keys.problem) return ['accounts_problem', 503]; // half set up: stay closed, don't let strangers in
  if (!keys.url) return '';
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return ['not_logged_in', 401];
  try {
    const r = await fetch(`${keys.url}/auth/v1/user`, { headers: { apikey: keys.anon, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
    return r.ok ? '' : r.status >= 500 || r.status === 429 ? ['accounts_down', 503] : ['not_logged_in', 401];
  } catch {
    return ['accounts_down', 503];
  }
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (error, status) => json({ error }, status);
const clip = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : '');

export async function POST(request) {
  const account = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim(); // a space copied with the key must not break it
  const token = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  if (!account || !token) return fail('not_set_up', 503);

  // Only answer the EasyFit page itself.
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return fail('bad_request', 403);

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return fail('rate_limit', 429);

  const no = await noEntry(request);
  if (no) return fail(...no);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail('bad_request', 400);
  }

  const raw = Array.isArray(body && body.messages) ? body.messages.slice(-MAX_MESSAGES) : [];
  const messages = raw
    .map((m) => {
      const role = m && m.role;
      const content = globalThis.EasyPlan.noKg(clip(m && m.content)).trim(); // no kilos to the AI
      return (role === 'user' || role === 'assistant') && content ? { role, content } : null;
    })
    .filter(Boolean);
  if (!messages.length || messages[messages.length - 1].role !== 'user') return fail('bad_request', 400);

  const c = (body && body.context) || {};
  const asked = Array.isArray(c.machines) ? c.machines : [];
  const machines = NAMES.filter((n) => asked.includes(n));
  if (!machines.length) return fail('bad_request', 400); // no safe list, no advice
  const about = [
    /^at (home|the gym)/.test(clip(c.where, 60)) && `They train ${clip(c.where, 60)}.`,
    clip(c.goal, 60) && `Their goal: ${clip(c.goal, 60)}.`,
    clip(c.muscles, 200) && `Muscles they want to train: ${clip(c.muscles, 200)}.`,
    clip(c.plan, 900) && `Today's plan: ${clip(c.plan, 900)}.`,
    clip(c.now, 200) && `Right now: ${clip(c.now, 200)}.`,
    clip(c.next, 200) && `Next scheduled workout: ${clip(c.next, 200)}.`,
  ]
    .filter(Boolean)
    .join('\n');

  const system = prompt(machines);
  let r;
  try {
    r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/v1/chat/completions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'system', content: about ? `${system}\n\n${about}` : system }, ...messages],
        stream: true,
        max_completion_tokens: 500,
        temperature: 0.5,
        chat_template_kwargs: { enable_thinking: false },
      }),
    });
  } catch (e) {
    console.error('Coach: no answer from Cloudflare', e && e.name);
    return fail('failed', 502);
  }
  if (!r.ok || !r.body) {
    // Cloudflare says "daily free allocation" when today's free messages are used up.
    const why = await r.text().catch(() => '');
    if (/daily free allocation|neurons/i.test(why)) return fail('daily_limit', 429);
    if (r.status === 429) return fail('busy', 429);
    console.error('Coach: Cloudflare answered', r.status, why.slice(0, 300));
    // Tell the owner what to repair: the Account ID does not exist, or the token is wrong or may not use Workers AI.
    if (/"code":\s*700[03]\b/.test(why)) return fail('ai_account', 502);
    if (r.status === 401 || r.status === 403) return fail('ai_key', 502);
    return fail('failed', 502);
  }

  // Cloudflare sends "data: {json}" lines; pass on only the words of the answer.
  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = '';
  const stream = new ReadableStream({
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        let out = '';
        for (const line of lines) {
          const d = line.trim();
          if (!d.startsWith('data:')) continue;
          const payload = d.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const chunk = JSON.parse(payload);
            out += (chunk.choices && chunk.choices[0] && chunk.choices[0].delta && chunk.choices[0].delta.content) || '';
          } catch {
            // a broken line: skip it
          }
        }
        if (out) {
          controller.enqueue(encoder.encode(out));
          return;
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
