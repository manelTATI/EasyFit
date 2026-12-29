// Makes the exercise pictures in img/ex/ from the 3D person: 440 x 440, clear background.
// Needed after a change in moves.js, body3d.js, coach3d.js or vendor/person.bin. Playwright is not part of the app:
//   npm install --no-save playwright && npx playwright install chromium
//   node tools/make-pictures.mjs            all of them, about 2 minutes
//   node tools/make-pictures.mjs walk run   only these
// Then: npm run stamp
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, normalize } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url)), only = process.argv.slice(2);
// Wide machines: a little further away, so nothing is cut at the edge.
const FAR = { walk: 0.84, 'incline-walk': 0.9, run: 0.86, stairs: 0.8, elliptical: 0.9, rowing: 0.84, 'leg-press': 0.88 };
const TYPE = { html: 'text/html', js: 'text/javascript', bin: 'application/octet-stream' };
const page = '<!doctype html><style>body{margin:0}#v{width:440px;height:440px;position:relative}</style><div id="v"></div>' + ['plan', 'body3d', 'moves', 'coach3d'].map((f) => `<script src="/${f}.js"></script>`).join('');
const server = createServer(async (q, a) => {
  const f = normalize(decodeURIComponent(q.url.split('?')[0]));
  if (f === '/') return a.writeHead(200, { 'content-type': TYPE.html }).end(page);
  try { const d = await readFile(join(root, f)); a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || TYPE.bin }).end(d); } catch { a.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await browser.newContext({ viewport: { width: 440, height: 440 } })).newPage();
await p.goto(`http://127.0.0.1:${server.address().port}/`);
await p.evaluate(async () => { await EasyCoach3D.load(); EasyCoach3D.mount(document.getElementById('v'), () => null); });
const all = await p.evaluate(() => EasyPlan.EX.map((e) => ({ id: e.id, one: !!e.one, loop: !!EasyMoves.ALL[e.id].loop })));
let n = 0;
for (const e of all.filter((x) => !only.length || only.includes(x.id))) {
  for (const [end, u] of e.one ? [['start', e.loop ? 0.3 : 1]] : [['start', e.loop ? 0.05 : 0], ['finish', e.loop ? 0.5 : 1]]) {
    const data = await p.evaluate(([id, k, zoom]) => {
      const v = EasyCoach3D.view; v.cam.zoom = zoom; v.cam.updateProjectionMatrix();
      EasyCoach3D.still(id, k, false, 0); EasyCoach3D.still(id, k, false, 0); return v.r.domElement.toDataURL('image/webp', 0.82);
    }, [e.id, u, FAR[e.id] || 1]);
    await writeFile(join(root, 'img/ex', `${e.id}-${end}.webp`), Buffer.from(data.split(',')[1], 'base64')); n++;
  }
}
console.log(n + ' pictures'); await browser.close(); server.close();
