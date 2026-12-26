// A small copy of Supabase's login service for the tests: same addresses, answers and error codes as the real one.
// fakeSupabase().handle(request) → Response. Change .mode to 'paused', or .closed to true, to test the bad days.
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const err = (status, error_code) => json({ code: status, error_code, msg: error_code }, status);

export function fakeSupabase({ key = 'sb_publishable_test', life = 3600 } = {}) {
  const rows = new Map(); // table profiles: email → { rev, data }
  const users = new Map(), refresh = new Map(), access = new Map(), log = [];
  let n = 0;
  const F = {
    key, life, users, log, rows, table: true, mode: 'ok', closed: false, code: '123456', emailFails: false,
    /** End every login of this person, as when the owner deletes a session. */
    end(email) { for (const m of [refresh, access]) for (const [k, v] of m) if (v === email) m.delete(k); },
    async handle(request) {
      const url = new URL(request.url), path = url.pathname.replace('/auth/v1/', ''), h = request.headers;
      const bearer = (h.get('authorization') || '').replace('Bearer ', '');
      const body = request.method === 'GET' ? {} : await request.json().catch(() => ({}));
      log.push({ path, query: url.search, apikey: h.get('apikey'), bearer, body });
      if (F.mode === 'paused') return json({ message: 'project paused' }, 540);
      if (h.get('apikey') !== F.key) return json({ message: 'Invalid API key' }, 401);
      if (bearer.startsWith('sb_')) return json({ message: 'Invalid JWT' }, 401); // a key is not a login
      const login = (email) => { const a = 'access-' + ++n, r = 'refresh-' + n; access.set(a, email); refresh.set(r, email); return json({ access_token: a, refresh_token: r, expires_in: F.life, user: { email } }); };
      if (path === '/rest/v1/profiles') {
        const me = access.get(bearer), q = url.searchParams, r = rows.get(me);
        if (!F.table) return json({ code: 'PGRST205' }, 404);
        if (!me) return json({ code: 'PGRST301' }, 401);
        const f = q.get('rev'), hit = r && (!f || f === 'not.is.null' || f === 'eq.' + r.rev), show = (x) => (q.get('select') === 'rev' ? { rev: x.rev } : x);
        if (request.method === 'POST') { if (r) return json({ code: '23505' }, 409); rows.set(me, { rev: 'rev-' + ++n, data: body.data }); return json([show(rows.get(me))], 201); }
        if (!f && request.method !== 'GET') return json({ code: '21000' }, 400); // Supabase refuses a change without a filter
        if (!hit) return json([]);
        if (request.method === 'PATCH') { r.rev = 'rev-' + ++n; r.data = body.data; }
        if (request.method === 'DELETE') rows.delete(me);
        return json([show(r)]);
      }
      const email = String(body.email || '').toLowerCase();
      if (path === 'signup') {
        if (F.closed) return err(422, 'signup_disabled');
        if (users.has(email)) return err(422, 'user_already_exists');
        users.set(email, body.password); return login(email);
      }
      if (path === 'token' && url.searchParams.get('grant_type') === 'password') return users.get(email) === body.password && email ? login(email) : err(400, 'invalid_credentials');
      if (path === 'token') { const who = refresh.get(body.refresh_token); if (!who) return err(400, 'refresh_token_not_found'); refresh.delete(body.refresh_token); return login(who); }
      if (path === 'recover') return F.emailFails ? err(400, 'email_address_not_authorized') : json({});
      if (path === 'verify') return body.token === F.code && users.has(email) ? login(email) : err(403, 'otp_expired');
      const me = access.get(bearer);
      if (!me) return err(403, 'session_not_found');
      if (path === 'user' && request.method === 'PUT') { if (users.get(me) === body.password) return err(422, 'same_password'); users.set(me, body.password); }
      if (path === 'logout') { access.delete(bearer); return new Response(null, { status: 204 }); }
      return json({ email: me });
    },
  };
  return F;
}
