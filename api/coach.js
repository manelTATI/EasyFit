// Vercel server function: EasyFit's AI coach, through Groq's free tier (https://console.groq.com).
// The key is read from GROQ_API_KEY, set in Vercel only: it is never in the app or in git.
//
// POST /api/coach
//   { messages: [{ role: 'user' | 'assistant', content: string }], context?: { muscles?, plan?, now?, next? } }
//   → the reply as a plain text stream. When the coach suggests another machine, its last line is "SWAP: <machine>".
// When accounts are set up (SUPABASE_URL and SUPABASE_ANON_KEY in Vercel), only logged-in people can use it,
// so strangers can't use up the free quota. Send the login as "Authorization: Bearer <token>".
// Errors: { error: 'rate_limit' | 'not_logged_in' | 'not_set_up' | 'bad_request' | 'busy' | 'failed' } with a status code.

// ---- Change the model here (free models: https://console.groq.com/docs/models) ----------
const MODEL = 'openai/gpt-oss-120b';
// ------------------------------------------------------------------------------------------

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_MESSAGES = 12;
const MAX_TEXT = 1000;
const MACHINES = ['Lat pulldown', 'Chest press', 'Leg press', 'Seated row', 'Shoulder press', 'Leg extension'];

const PROMPT = `You are the coach inside EasyFit, a gym app for beginners who train on machines.
- Answer in at most 4 short lines, or a numbered list of up to 4 short steps. Be friendly and clear.
- Plain text only: no headings, no tables, no bold, no emoji.
- Reply in the language the person writes in.
- The gym has these machines: ${MACHINES.join(', ')}. Only suggest these.
- If a machine is busy or the person wants another exercise, pick the best machine for the same muscles,
  say why in one line, and end your answer with a last line exactly like: SWAP: Seated row
- Give weights as a gentle start (a weight they can lift 12 times with good form) and say to go up slowly.
- Only talk about training, machines, form, rest, routines, recovery and simple eating tips.
  For anything else, say you can only help with training.
- You are not a doctor. If they feel sharp pain, dizziness or chest pain, tell them to stop now and see a doctor.`;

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

/** Is this a logged-in EasyFit user? Without accounts set up, everyone is let in (the limit above still applies). */
async function loggedIn(request) {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return true;
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return false;
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
    return r.ok;
  } catch {
    return false;
  }
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (error, status) => json({ error }, status);
const clip = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : '');

export async function POST(request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail('not_set_up', 503);

  // Only answer the EasyFit page itself.
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return fail('bad_request', 403);

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return fail('rate_limit', 429);

  if (!(await loggedIn(request))) return fail('not_logged_in', 401);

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
      const content = clip(m && m.content).trim();
      return (role === 'user' || role === 'assistant') && content ? { role, content } : null;
    })
    .filter(Boolean);
  if (!messages.length || messages[messages.length - 1].role !== 'user') return fail('bad_request', 400);

  const c = (body && body.context) || {};
  const about = [
    clip(c.muscles, 200) && `Muscles they want to train: ${clip(c.muscles, 200)}.`,
    clip(c.plan, 400) && `Today's plan: ${clip(c.plan, 400)}.`,
    clip(c.now, 200) && `Right now: ${clip(c.now, 200)}.`,
    clip(c.next, 200) && `Next scheduled workout: ${clip(c.next, 200)}.`,
  ]
    .filter(Boolean)
    .join('\n');

  let r;
  try {
    r = await fetch(GROQ_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'system', content: about ? `${PROMPT}\n\n${about}` : PROMPT }, ...messages],
        stream: true,
        max_completion_tokens: 500,
        temperature: 0.5,
        reasoning_effort: 'low',
        include_reasoning: false,
      }),
    });
  } catch {
    return fail('failed', 502);
  }
  if (r.status === 429) return fail('busy', 429);
  if (!r.ok || !r.body) return fail('failed', 502);

  // Groq sends "data: {json}" lines; pass on only the words of the answer.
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
