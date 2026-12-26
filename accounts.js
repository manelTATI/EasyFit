/*
 * EasyFit's accounts: email and password through Supabase's web API (no library), and whose data is on this phone.
 * Nothing here touches the page, so tests/accounts.test.mjs can run it with a fake Supabase.
 * The Supabase address and public key come from /api/config (set in Vercel), so nothing is in git.
 */
var EasyAccounts = (function () {
  'use strict';
  /** What is saved on the phone for each person: easyfit-<kind>:<email>, or :phone without an account. */
  var KINDS = ['health', 'training', 'extra', 'workout', 'saved', 'schedule', 'mine'];
  /** What the account remembers on the server (tools/profiles.sql). Today's extras and a workout that is going on stay on the phone. */
  var CLOUD = ['health', 'training', 'saved', 'schedule', 'mine'];
  // Parts of the schedule that are about this phone, not about the person.
  var HERE = ['notify', 'push', 'pushWhy', 'fired', 'cal'];
  var MIN_PASSWORD = 6;
  // Supabase's codes for a login that is over. Anything else (no internet, a wrong key, a pause) must not log anyone out.
  var OVER = ['refresh_token_not_found', 'refresh_token_already_used', 'session_expired', 'session_not_found', 'user_not_found', 'user_banned', 'invalid_grant', 'bad_jwt', 'validation_failed'];

  /** What to say when an account step did not work. Never blames the person. */
  function say(e) {
    switch (e && e.code) {
      case 'invalid_credentials': case 'invalid_grant': return 'That email and password don’t match. Check both, or tap “I’m new” if you don’t have an account yet.';
      case 'wrong_current': return 'That is not your password now. Check it and try again.';
      case 'user_already_exists': case 'email_exists': return 'You already have an account with this email. Type its password to log in.';
      case 'signup_disabled': case 'email_provider_disabled': return 'New accounts are closed. Ask the app owner to add you. If you already have an account, tap “I have an account”.';
      case 'user_banned': return 'This account is closed. Ask the app owner about it.';
      case 'weak_password': return 'This password is too easy to guess. Try a longer one, with letters and numbers.';
      case 'same_password': return 'This is already your password. Pick a new one.';
      case 'email_address_invalid': case 'validation_failed': return 'This email doesn’t seem to work. Could you check the spelling?';
      case 'email_not_confirmed': return 'This account still needs to be confirmed. Check your email for a link, or ask the app owner.';
      case 'otp_expired': return 'That code didn’t work, or it is too old. Check it, or send a new one.';
      case 'email_address_not_authorized': case 'email_failed': return 'EasyFit can’t send an email to this address yet. Ask the app owner to help you.';
      case 'over_email_send_rate_limit': return 'EasyFit can only send a few emails an hour. Try again in an hour, or ask the app owner.';
      case 'over_request_rate_limit': return 'Lots of tries just now. Take a short break, then try again.';
      case 'not_set_up': return 'Accounts are not switched on yet. You can continue on this phone.';
      case 'secret_key': return 'The wrong key is in Vercel. Use the publishable key, and replace the secret one in Supabase.';
      case 'wrong_key': return 'The key in Vercel is not the right one. Use the publishable key from Supabase.';
      case 'bad_key': return 'Supabase does not accept the key in Vercel. The app owner can copy the publishable key again.';
      case 'missing_key': return 'The key is missing in Vercel. Add the publishable key as SUPABASE_ANON_KEY, then redeploy.';
      case 'missing_url': return 'The project address is missing in Vercel. Add it as SUPABASE_URL, then redeploy.';
      case 'wrong_url': return 'The project address in Vercel is not right. It looks like https://abc.supabase.co.';
      case 'down': return 'The account service is not answering. The app owner can open supabase.com and check if the project is paused.';
      case 'server': return 'EasyFit’s server is not answering. Try again in a minute.';
      case 'offline': return 'I can’t reach the internet right now. Try again in a moment?';
    }
    return 'Hmm, that didn’t work. Try again in a moment?';
  }

  /**
   * env: { store (localStorage), fetch, plan (EasyPlan), now?, onLeave?(token), onEnter?(), onExpire?() }
   * onLeave runs before another person takes over this phone, onExpire after a login ran out.
   */
  function create(env) {
    var store = env.store, now = env.now || Date.now, cfg = null, checking = null, renewing = null;
    var A = { auth: {}, state: 'unknown', why: '' }; // state: 'unknown' | 'on' | 'off' | 'offline' | 'server' | a problem from /api/config
    function get(k) { try { return store.getItem(k); } catch (e) { return null; } }
    function saved() { try { return JSON.parse(get('easyfit-auth')) || {}; } catch (e) { return {}; } }
    function save() { try { store.setItem('easyfit-auth', JSON.stringify(A.auth)); } catch (e) {} }
    function tell(name, arg) { if (env[name]) env[name](arg); }
    function timed(job, ms) {
      return new Promise(function (ok, no) { var t = setTimeout(function () { no(new Error('slow')); }, ms); job.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); no(e); }); });
    }
    function askConfig() { return timed(env.fetch('api/config', { cache: 'no-store' }), 10000); }

    /** Are accounts switched on? Gives { url, anon } or null, and sets A.state. */
    function check(again) {
      if (cfg && !again) return Promise.resolve(cfg);
      if (checking) return checking;
      checking = askConfig().then(function (r) {
        if (r.status === 404) return {}; // a copy of the page without the server functions
        if (!r.ok) throw { server: true };
        return r.json();
      }).then(function (c) {
        cfg = c && c.url && c.anon ? c : null;
        A.state = cfg ? 'on' : c && c.problem || 'off';
      }).catch(function (e) { if (!cfg) A.state = e && e.server ? 'server' : 'offline'; })
        .then(function () { checking = null; return cfg; });
      return checking;
    }

    /** Call Supabase Auth. Rejects with { code, status }: see say(). */
    function call(path, body, token, method) {
      return check().then(function (c) {
        if (!c) throw { code: A.state === 'off' ? 'not_set_up' : A.state };
        // The public key goes only in apikey. "Bearer" is only for the person's own login.
        var h = { apikey: c.anon, 'content-type': 'application/json' };
        if (token) h.authorization = 'Bearer ' + token;
        return timed(env.fetch(c.url + '/auth/v1/' + path, { method: method || 'POST', headers: h, body: body ? JSON.stringify(body) : undefined }), 15000)
          // No answer: is it the internet, or only Supabase (a paused project)? EasyFit's own server knows.
          .catch(function () { return askConfig().then(function (r) { return r.ok; }, function () { return false; }).then(function (ok) { throw { code: ok ? 'down' : 'offline' }; }); })
          .then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (d) {
              d = d || {};
              if (r.ok) return d;
              var code = [d.error_code, d.code, d.error].filter(function (x) { return typeof x === 'string' && x; })[0] || '';
              if (r.status === 500 && path.indexOf('recover') === 0) code = 'email_failed';
              else if (r.status > 500) code = 'down'; // 540: the project is paused
              else if (r.status === 429 && !code) code = 'over_request_rate_limit';
              else if (r.status === 401 && !code) code = 'bad_key';
              throw { code: code, status: r.status };
            });
          });
      });
    }

    function session(d, email) { return { access: d.access_token, refresh: d.refresh_token, exp: now() + (d.expires_in || 3600) * 1000, email: email }; }
    /** Someone logged in. False when there was no login in the answer. Data from "no account" stays where it is: see answer(). */
    function enter(d, typed) {
      if (!d || !d.access_token) return false;
      var a = A.auth, email = ((d.user && d.user.email) || typed || '').trim().toLowerCase(), before = a.session ? a.session.email : a.expired;
      if (!email) return false;
      if (before && before !== email) tell('onLeave', a.session && a.session.access);
      a.session = session(d, email);
      a.localOnly = false; a.hadAccount = true; a.lastEmail = email; a.expired = ''; a.ask = guestHas();
      save(); tell('onEnter');
      return true;
    }
    /** The login ran out. The data stays on the phone, and comes back after the next login. */
    function expire() {
      var a = A.auth; if (!a.session) return;
      a.expired = a.lastEmail = a.session.email; a.session = null; a.ask = false;
      save(); tell('onExpire');
    }
    /** A login token that is still good, or null (A.why says why). Everybody who asks at the same moment shares one renewal. */
    function token(renew) {
      var s0 = A.auth.session;
      A.why = '';
      if (!s0) return Promise.resolve(null);
      if (renewing) return renewing;
      if (!renew && now() < s0.exp - 60000) return Promise.resolve(s0.access);
      // Another tab may have renewed it already.
      function elsewhere() {
        var s = saved().session;
        if (A.auth.session !== s0 || !s || s.email !== s0.email || s.refresh === s0.refresh || now() >= s.exp - 60000) return null;
        A.auth.session = s; return s.access;
      }
      var other = elsewhere(); if (other) return Promise.resolve(other);
      renewing = call('token?grant_type=refresh_token', { refresh_token: s0.refresh }).then(function (d) {
        if (A.auth.session !== s0 || !d.access_token) return null; // logged out while waiting
        A.auth.session = session(d, s0.email); save();
        return d.access_token;
      }, function (e) {
        if (A.auth.session !== s0) return null;
        if (OVER.indexOf(e.code) >= 0 || !e.code && (e.status === 400 || e.status === 403)) { var t = elsewhere(); if (t) return t; expire(); } else A.why = e.code || 'server';
        return null;
      }).then(function (t) { renewing = null; return t; });
      return renewing;
    }

    function logIn(email, password) {
      return call('token?grant_type=password', { email: email.trim(), password: password }).then(function (d) { if (!enter(d, email)) throw { code: '' }; });
    }
    function signUp(email, password) {
      return call('signup', { email: email.trim(), password: password })
        .then(function (d) { if (!enter(d, email)) throw { code: 'email_not_confirmed' }; })
        .catch(function (e) {
          if (['user_already_exists', 'email_exists', 'signup_disabled'].indexOf(e.code) < 0) throw e;
          // They have an account and typed the right password: they just want to get in.
          return logIn(email, password).catch(function (e2) { throw e2.code === 'invalid_credentials' || e2.code === 'invalid_grant' ? e : e2; });
        });
    }
    function sendReset(email, back) { return call('recover?redirect_to=' + encodeURIComponent(back), { email: email.trim() }); }
    function useCode(email, code) { return call('verify', { type: 'recovery', email: email.trim(), token: code }).then(function (d) { if (!enter(d, email)) throw { code: 'otp_expired' }; }); }
    /** After a reset code or link: the person is logged in already. */
    function newPassword(password) {
      return token().then(function (t) {
        if (!t) throw { code: A.why || 'otp_expired' };
        return call('user', { password: password }, t, 'PUT').catch(function (e) { if (e.code !== 'same_password') throw e; });
      });
    }
    /** From the account card: the password they have now is checked first, because phones are shared. */
    function changePassword(current, password) {
      var s0 = A.auth.session;
      return call('token?grant_type=password', { email: s0.email, password: current })
        .catch(function (e) { throw e.code === 'invalid_credentials' || e.code === 'invalid_grant' ? { code: 'wrong_current' } : e; })
        .then(function (d) {
          if (!A.auth.session || A.auth.session.email !== s0.email || !d.access_token) throw { code: '' };
          A.auth.session = session(d, s0.email); save();
          return call('user', { password: password }, d.access_token, 'PUT');
        });
    }
    /** Only this phone: the other phones of this person stay logged in. The next person must not see this email. */
    function logOut() {
      var a = A.auth;
      a.session = null; a.localOnly = false; a.lastEmail = ''; a.expired = ''; a.ask = false; save();
    }
    function stayLocal() {
      var a = A.auth;
      if (a.expired) tell('onLeave', null);
      a.localOnly = true; a.expired = ''; a.lastEmail = ''; save();
    }

    // ---- Data from "no account" on this phone ----
    function guestHas() { return KINDS.some(function (k) { return !!get('easyfit-' + k + ':phone'); }); }
    /** Does the account already have a check-up or workouts here? */
    function mineHas() { var s = A.auth.session; return !!s && ['health', 'training'].some(function (k) { return !!get('easyfit-' + k + ':' + s.email); }); }
    /** "Is the EasyFit data on this phone yours?" No: it stays where it was. False when it could not be saved (nothing is lost then). */
    function answer(yes) {
      var s = A.auth.session, old = {}, k;
      if (!s) return false;
      if (yes) try {
        var mine = {}, guest = {};
        KINDS.forEach(function (x) { old[x] = get('easyfit-' + x + ':' + s.email); mine[x] = JSON.parse(old[x] || 'null'); guest[x] = JSON.parse(get('easyfit-' + x + ':phone') || 'null'); });
        var all = env.plan.join(mine, guest);
        KINDS.forEach(function (x) { if (all[x]) store.setItem('easyfit-' + x + ':' + s.email, JSON.stringify(all[x])); });
        KINDS.forEach(function (x) { store.removeItem('easyfit-' + x + ':phone'); });
      } catch (e) { // the phone is full: put everything back
        for (k in old) try { if (old[k]) store.setItem('easyfit-' + k + ':' + s.email, old[k]); else store.removeItem('easyfit-' + k + ':' + s.email); } catch (e2) {}
        return false;
      }
      A.auth.ask = false; save();
      return true;
    }

    // ---- What the account remembers: one row on the server for each person ----
    var syncing = null;
    A.cloud = ''; // '' not tried yet | 'on' | 'waiting' (newer data is ready, but not now) | 'not_set_up' | another problem
    function parse(k) { try { return JSON.parse(get(k)); } catch (e) { return null; } }
    function part(o, keep) { var out = {}, k; for (k in o) if ((HERE.indexOf(k) >= 0) === keep) out[k] = o[k]; return out; }
    function pack(me) {
      var out = {};
      CLOUD.forEach(function (k) { var v = parse('easyfit-' + k + ':' + me); if (v) out[k] = k === 'schedule' ? part(v, false) : v; });
      return out;
    }
    /** A short fingerprint: did anything change since the last save? */
    function print(o) {
      var t = JSON.stringify(o), a = 5381, b = 52711, i;
      for (i = 0; i < t.length; i++) { a = a * 33 ^ t.charCodeAt(i); b = b * 31 ^ t.charCodeAt(i); }
      return t.length + '.' + (a >>> 0) + '.' + (b >>> 0);
    }
    /** What this phone knows about the row: { rev, sum } of the last save, or { gone } when it must still be deleted. */
    function meta(me) { return parse('easyfit-sync:' + me) || {}; }
    function setMeta(me, m) { try { store.setItem('easyfit-sync:' + me, JSON.stringify(m)); } catch (e) {} }
    /** Put the server's data on the phone. When it does not fit, everything stays as it was. */
    function unpack(me, data) {
      var old = {}, k;
      try {
        CLOUD.forEach(function (x) {
          var key = 'easyfit-' + x + ':' + me, v = data[x];
          old[key] = get(key);
          if (v && x === 'schedule') v = Object.assign({}, v, part(parse(key) || {}, true));
          if (v) store.setItem(key, JSON.stringify(v)); else store.removeItem(key);
        });
      } catch (e) {
        for (k in old) try { if (old[k]) store.setItem(k, old[k]); else store.removeItem(k); } catch (e2) {}
        throw { code: 'full' };
      }
    }
    /** Two phones changed something: add them together, each workout once, and keep the stricter limits. */
    function merge(a, b) {
      if (a.training && b.training) {
        var seen = (a.training.log || []).map(function (l) { return JSON.stringify(l); });
        b = Object.assign({}, b, { training: Object.assign({}, b.training, { log: (b.training.log || []).filter(function (l) { return seen.indexOf(JSON.stringify(l)) < 0; }) }) });
      }
      return Object.assign({}, a, env.plan.join(a, b));
    }
    function row(method, query, body, t) {
      return check().then(function (c) {
        if (!c) throw { code: A.state === 'offline' || A.state === 'server' ? 'offline' : 'not_set_up' };
        return timed(env.fetch(c.url + '/rest/v1/profiles' + query, { method: method, headers: { apikey: c.anon, authorization: 'Bearer ' + t, 'content-type': 'application/json', prefer: 'return=representation' }, body: body ? JSON.stringify(body) : undefined }), 15000)
          .catch(function () { throw { code: 'offline' }; });
      }).then(function (r) {
        if (!r.ok) throw { code: r.status === 404 ? 'not_set_up' : r.status === 409 ? 'again' : r.status > 500 ? 'offline' : 'failed' };
        return r.json();
      });
    }
    /**
     * Make the phone and the account the same. may(): is this a good moment to change what is on the screen?
     * Gives true when the data on the phone changed. Never rejects: A.cloud says how it went.
     */
    function sync(may) {
      if (syncing) return syncing.then(function () { return sync(may); });
      if (!A.auth.session) return Promise.resolve(false);
      var me = A.auth.session.email, tok;
      function same() { if (!A.auth.session || A.auth.session.email !== me) throw { code: 'left' }; }
      function put(rev, sum) { same(); return function (rows) { if (!rows[0]) throw { code: 'again' }; if (!meta(me).gone) setMeta(me, { rev: rows[0].rev, sum: sum }); }; }
      function send(rev) {
        same();
        var data = pack(me), done = put(rev, print(data));
        return (rev ? row('PATCH', '?select=rev&rev=eq.' + rev, { data: data }, tok) : row('POST', '?select=rev', { data: data }, tok)).then(done);
      }
      function once() {
        return Promise.resolve(meta(me).gone && row('DELETE', '?select=rev&rev=not.is.null', null, tok).then(function () { setMeta(me, {}); }))
          .then(function () { return row('GET', '?select=rev', null, tok); }).then(function (rows) {
            same();
            var here = pack(me), any = Object.keys(here).length > 0, m = any ? meta(me) : {}, changed = print(here) !== m.sum;
            // Deleted on another phone: do not bring it back by itself.
            if (!rows[0]) return any && (!m.rev || changed) ? send().then(function () { return false; }) : false;
            if (rows[0].rev === m.rev) return changed ? send(m.rev).then(function () { return false; }) : false;
            return row('GET', '?select=rev,data', null, tok).then(function (rows) {
              same();
              var r = rows[0], d = r && r.data;
              if (!r || meta(me).gone) throw { code: 'again' };
              if (!d || typeof d !== 'object') throw { code: 'failed' };
              if (may && !may()) throw { code: 'waiting' };
              here = pack(me); changed = print(here) !== m.sum;
              var noLog = !(here.training && (here.training.log || []).length), empty = env.plan.missing(here.health) && noLog;
              if (m.rev ? !changed : empty) { unpack(me, d); setMeta(me, { rev: r.rev, sum: print(pack(me)) }); return true; }
              // The first time on this phone the account comes first; after that, what was just changed here.
              unpack(me, m.rev || env.plan.missing(d.health) && !env.plan.missing(here.health) ? merge(here, d) : merge(d, here));
              setMeta(me, { rev: r.rev, sum: '' });
              return send(r.rev).then(function () { return true; }, function () { return true; }); // not sent: the next time
            });
          });
      }
      syncing = token().then(function (t) {
        if (!t) throw { code: A.why || 'offline' };
        tok = t;
        return once().catch(function (e) { if (e && e.code === 'again') return once(); throw e; });
      }).then(function (changed) { A.cloud = 'on'; return changed; }, function (e) { if (!e || e.code !== 'left') A.cloud = e && e.code || 'failed'; return false; })
        .then(function (changed) { syncing = null; return changed; });
      return syncing;
    }
    /** Is there something on this phone that the account does not have yet? */
    function unsaved() { var s = A.auth.session; if (!s) return false; var m = meta(s.email), p = pack(s.email); return !!m.gone || Object.keys(p).length > 0 && print(p) !== m.sum; }
    /** "Delete my data": the row on the server goes too, now or when there is internet again. */
    function forget() { if (A.auth.session) setMeta(A.auth.session.email, { gone: true }); }

    A.auth = saved();
    // The schedule was one for the whole phone. It belongs to whoever used the app without an account; a person who is logged in is asked.
    var oldPlan = get('easyfit-schedule');
    if (oldPlan) try {
      if (!get('easyfit-schedule:phone')) store.setItem('easyfit-schedule:phone', oldPlan);
      store.removeItem('easyfit-schedule');
      if (A.auth.session) { A.auth.ask = true; save(); }
    } catch (e) {}

    A.check = check; A.call = call; A.token = token; A.enter = enter; A.expire = expire; A.save = save; A.saved = saved;
    A.logIn = logIn; A.signUp = signUp; A.sendReset = sendReset; A.useCode = useCode; A.newPassword = newPassword; A.changePassword = changePassword;
    A.logOut = logOut; A.stayLocal = stayLocal; A.guestHas = guestHas; A.mineHas = mineHas; A.answer = answer;
    A.sync = sync; A.unsaved = unsaved; A.forget = forget;
    return A;
  }
  return { create: create, say: say, KINDS: KINDS, CLOUD: CLOUD, MIN_PASSWORD: MIN_PASSWORD };
})();
if (typeof globalThis !== 'undefined') globalThis.EasyAccounts = EasyAccounts;
