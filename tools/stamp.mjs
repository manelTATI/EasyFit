// Puts a fingerprint of the app's files in sw.js, so phones download the new version after a change.
// Run: npm run stamp
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const text = (f) => readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n');
const LINE = /const VERSION = '[^']*';/;

/** The files sw.js keeps on the phone. */
export function files() {
  const src = text('sw.js');
  return new Function(src.slice(src.indexOf('const EX ='), src.indexOf("self.addEventListener('install'")) + 'return FILES.concat(LATER);')();
}
export function fingerprint() {
  const h = createHash('sha256').update(text('sw.js').replace(LINE, ''));
  for (const f of files()) h.update(f).update(/\.(webp|png|bin)$/.test(f) ? readFileSync(new URL(f, root)) : text(f === './' ? 'index.html' : f));
  return h.digest('hex').slice(0, 10);
}
export const stamped = () => text('sw.js').match(/const VERSION = '([^']*)'/)[1];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = fingerprint();
  writeFileSync(new URL('sw.js', root), text('sw.js').replace(LINE, `const VERSION = '${v}';`));
  console.log('sw.js version ' + v);
}
