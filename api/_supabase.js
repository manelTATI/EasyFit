// Reads the two Supabase values from Vercel, and forgives small copy mistakes. Used by api/config.js and api/coach.js.
// (Vercel makes no address for files in api/ that start with "_".)
//
// SUPABASE_URL: the project address, with or without a path. SUPABASE_ANON_KEY or SUPABASE_PUBLISHABLE_KEY: the publishable
// key (sb_publishable_…) or the old anon key.
//
// readKeys() → { url, anon } when all is well, {} when nothing is set, or { problem }:
//   'secret_key'  a secret key is in Vercel: it must never reach the browser
//   'wrong_key'   not a key made for the browser
//   'missing_url' | 'missing_key' | 'wrong_url'

const clean = (v) => String(v || '').replace(/[\s"'`“”‘’]+/g, '');

/** 'public', 'secret' or 'other'. Only a key we know is public may go to the browser. */
function keyKind(key) {
  if (key.startsWith('sb_publishable_')) return 'public';
  if (key.startsWith('sb_secret_')) return 'secret';
  try {
    const role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role;
    return role === 'anon' ? 'public' : role === 'service_role' ? 'secret' : 'other';
  } catch {
    return 'other';
  }
}

/** Only the origin of the address, or '' when it is not a project address. */
function projectUrl(text) {
  try {
    const u = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
    // The address of the dashboard page, copied from the browser: the project's name is in it.
    if (/^(app\.)?supabase\.com$/.test(u.hostname)) {
      const ref = u.pathname.match(/\/project\/([a-z0-9]{20})(\/|$)/);
      return ref ? `https://${ref[1]}.supabase.co` : '';
    }
    if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) return u.origin;
    return u.hostname.includes('.') ? 'https://' + u.host : '';
  } catch {
    return '';
  }
}

export function readKeys(env = process.env) {
  const address = clean(env.SUPABASE_URL);
  const keys = [env.SUPABASE_ANON_KEY, env.SUPABASE_PUBLISHABLE_KEY].map(clean).filter(Boolean);
  if ([address, ...keys].some((k) => keyKind(k) === 'secret')) return { problem: 'secret_key' };
  if (!address && !keys.length) return {};
  if (!address) return { problem: 'missing_url' };
  if (!keys.length) return { problem: 'missing_key' };
  const anon = keys.find((k) => keyKind(k) === 'public');
  if (!anon) return { problem: 'wrong_key' };
  const url = projectUrl(address);
  return url ? { url, anon } : { problem: 'wrong_url' };
}
