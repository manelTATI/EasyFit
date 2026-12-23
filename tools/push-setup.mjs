// Prepares the reminders that arrive when EasyFit is closed. Run: npm run push-setup -- https://your-app.vercel.app
// It writes two private files that git ignores. It never shows the key on screen.
import { createECDH } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { secretFor } from '../api/push.js';

const root = new URL('../', import.meta.url), keyFile = new URL('push-key.local.txt', root);
let site;
try { site = new URL(process.argv[2]); } catch { /* handled below */ }
if (!site || site.protocol !== 'https:') {
  console.error('Add the address of your app, for example:\n  npm run push-setup -- https://your-app.vercel.app');
  process.exit(1);
}
// Keep the first key: a new one would turn off the reminders on every phone.
let key = existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : '';
if (!key) {
  const e = createECDH('prime256v1'); e.generateKeys();
  key = Buffer.from(e.getPrivateKey('hex').padStart(64, '0'), 'hex').toString('base64url');
  writeFileSync(keyFile, key + '\n');
}
const sql = readFileSync(new URL('reminders.sql', import.meta.url), 'utf8').replace(/^-- EasyFit reminders\..*$/m, '-- EasyFit reminders. Private: it has a secret in it.');
writeFileSync(new URL('push-setup.local.sql', root), sql.replace('__URL__', site.origin).replace('__SECRET__', secretFor(key)));
console.log(`Done, for ${site.origin}.
1. Vercel, Settings, Environment Variables: add PUSH_KEY. Its value is in push-key.local.txt.
2. Redeploy.
3. Supabase, SQL Editor: paste everything from push-setup.local.sql, then tap Run.
Do not share these two files.`);
