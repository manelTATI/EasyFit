// Makes vendor/person.bin, the 3D person, from MakeHuman's core files (CC0). You only need this to change how the person looks.
// Run: node tools/make-person.mjs <folder>, with these files from github.com/makehumancommunity/makehuman (makehuman/data):
//   3dobjs/base.obj, rigs/default.mhskel, rigs/default_weights.mhw, and from targets/macrodetails: caucasian-male-young,
//   universal-male-young-averagemuscle-averageweight, universal-male-young-maxmuscle-averageweight,
//   proportions/male-young-maxmuscle-averageweight-idealproportions (.target).
// The person is a training figure: an athletic body without a face, so you look at the movement and at the muscles that work.
// The shorts, shoes, the smooth head and the places of the muscles are made here, from the shape of the body.
import { readFileSync, writeFileSync } from 'node:fs';

const dir = process.argv[2].replace(/[\\/]$/, '') + '/', read = (f) => readFileSync(dir + f, 'utf8');
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), len = (a) => Math.hypot(...a);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- The body ----
const V = [], groups = {}; let g = '';
for (const l of read('base.obj').split('\n')) {
  const p = l.trim().split(/\s+/);
  if (p[0] === 'v') V.push(p.slice(1, 4).map(Number));
  else if (p[0] === 'g') groups[g = p[1]] ||= [];
  else if (p[0] === 'f') groups[g].push(p.slice(1).map((x) => parseInt(x, 10) - 1));
}
for (const [f, k] of [['caucasian-male-young', 1], ['universal-male-young-averagemuscle-averageweight', 0.2], ['universal-male-young-maxmuscle-averageweight', 0.8], ['male-young-maxmuscle-averageweight-idealproportions', 0.75]])
  for (const l of read(f + '.target').split('\n')) { const p = l.trim().split(/\s+/); if (p.length === 4 && p[0][0] !== '#') V[+p[0]] = add(V[+p[0]], p.slice(1).map(Number), k); }
const bodyIds = new Set(groups.body.flat()), top = Math.max(...[...bodyIds].map((i) => V[i][1])), low = Math.min(...[...bodyIds].map((i) => V[i][1]));
const SOLE = 0.022, size = (1.76 - SOLE) / (top - low);
V.forEach((v, i) => { V[i] = [v[0] * size, (v[1] - low) * size + SOLE, v[2] * size]; });

// ---- The skeleton: fewer bones, and at rest every bone looks the same way as the world ----
const sk = JSON.parse(read('default.mhskel')), joint = (n) => { const l = sk.joints[n]; return l.map((i) => V[i]).reduce((a, b) => add(a, b), [0, 0, 0]).map((x) => x / l.length); };
const KEEP = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head'];
for (const s of ['L', 'R']) {
  KEEP.push(...['clavicle', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist'].map((b) => b + '.' + s));
  for (let f = 1; f <= 5; f++) for (let j = 1; j <= 3; j++) KEEP.push(`finger${f}-${j}.${s}`);
  KEEP.push(...['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot', 'toe1-1'].map((b) => b + '.' + s));
}
const keeper = (b) => { while (b && !KEEP.includes(b)) b = /^toe/.test(b) ? 'toe1-1.' + b.slice(-1) : sk.bones[b].parent; return b; };
const bones = KEEP.map((n) => {
  let at = joint(sk.bones[n].head); if (n.startsWith('toe')) at = mix(at, joint(sk.bones['toe4-1.' + n.slice(-1)].head), 0.4);
  const p = sk.bones[n].parent; return { n, p: KEEP.indexOf(keeper(p)), at };
});
const end = { head: joint(sk.bones.head.tail) }; for (const s of ['L', 'R']) end['wrist.' + s] = joint(sk.bones['finger3-1.' + s].head);
const W = V.map(() => ({}));
for (const [b, l] of Object.entries(JSON.parse(read('default_weights.mhw')).weights)) { const k = KEEP.indexOf(keeper(b)); for (const [i, w] of l) W[i][k] = (W[i][k] || 0) + w; }
const at = (n) => bones[KEEP.indexOf(n)].at;

// ---- Small tools for surfaces: { v: points, w: weights, f: triangles } ----
function part(faces) {
  const ids = new Map(), m = { v: [], w: [], f: [] }, id = (i) => { if (!ids.has(i)) { ids.set(i, m.v.length); m.v.push(V[i]); m.w.push(W[i]); } return ids.get(i); };
  for (const f of faces) { const q = f.map(id); for (let k = 2; k < q.length; k++) if (q[0] !== q[k] && q[k] !== q[k - 1]) m.f.push([q[0], q[k - 1], q[k]]); }
  return m;
}
const blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] * (1 - t); for (const k in b) o[k] = (o[k] || 0) + b[k] * t; return o; };
/** Keep the part where f(point, weights) > 0, with a clean cut. */
function clip(m, f) {
  const d = m.v.map((p, i) => f(p, m.w[i])), o = { v: [], w: [], f: [] }, ids = new Map(), cut = new Map();
  const id = (i) => { if (!ids.has(i)) { ids.set(i, o.v.length); o.v.push(m.v[i]); o.w.push(m.w[i]); } return ids.get(i); };
  const mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!cut.has(k)) { const t = d[a] / (d[a] - d[b]); cut.set(k, o.v.length); o.v.push(mix(m.v[a], m.v[b], t)); o.w.push(blend(m.w[a], m.w[b], t)); } return cut.get(k); };
  for (const t of m.f) {
    const poly = [];
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (d[a] > 0) poly.push(id(a)); if (d[a] > 0 !== d[b] > 0) poly.push(mid(a, b)); }
    for (let k = 2; k < poly.length; k++) o.f.push([poly[0], poly[k - 1], poly[k]]);
  }
  return o;
}
function normals(m) {
  const n = m.v.map(() => [0, 0, 0]);
  for (const t of m.f) { const c = cross(sub(m.v[t[1]], m.v[t[0]]), sub(m.v[t[2]], m.v[t[0]])); for (const i of t) n[i] = add(n[i], c); }
  return n.map(norm);
}
function rim(m) { const e = new Map(); for (const t of m.f) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], r = b + '_' + a; if (e.has(r)) e.delete(r); else e.set(a + '_' + b, [a, b]); } return [...e.values()]; }
/** Softer: every point moves to the middle of its neighbors. The rim only follows the rim. */
function smooth(m, times, k = 0.5) {
  const near = m.v.map(() => new Set()), edge = new Set(), R = rim(m);
  for (const t of m.f) for (let j = 0; j < 3; j++) { near[t[j]].add(t[(j + 1) % 3]); near[t[j]].add(t[(j + 2) % 3]); }
  R.flat().forEach((i) => { edge.add(i); }); edge.forEach((i) => near[i].clear()); R.forEach(([a, b]) => { near[a].add(b); near[b].add(a); });
  let v = m.v; while (times--) v = v.map((p, i) => near[i].size ? mix(p, [...near[i]].reduce((a, j) => add(a, v[j]), [0, 0, 0]).map((x) => x / near[i].size), k) : p);
  return { ...m, v };
}
/** Cloth: away from the skin by d(point), and folded inward at the hem. */
function cloth(m, d, fold = 0.008) {
  const n = normals(m), o = { v: m.v.map((p, i) => add(p, n[i], d(p))), w: m.w.slice(), f: m.f.slice() }, r = rim(m), ids = new Map();
  const inside = (i) => { if (!ids.has(i)) { ids.set(i, o.v.length); o.v.push(add(o.v[i], n[i], -fold)); o.w.push(m.w[i]); } return ids.get(i); };
  for (const [a, b] of r) { const x = inside(a), y = inside(b); o.f.push([a, x, b], [b, x, y]); }
  return o;
}
const out = { v: [], n: [], w: [], c: [], f: [], z: [], s: [] };
/** Color, muscles (two for each point: number and how much) and shade (dark in the folds, light on the muscles). */
function paint(m, color, more = {}) {
  const n = more.normal || normals(m), base = out.v.length;
  m.v.forEach((p, i) => { out.v.push(p); out.n.push(n[i]); out.w.push(m.w[i]); out.c.push(color); out.z.push(m.z ? m.z[i] : [0, 0, 0, 0]); out.s.push(m.s ? m.s[i] : 0.72); });
  m.f.forEach((t) => out.f.push(t.map((i) => i + base)));
}
const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
const bone = (w, re) => { let s = 0; for (const k in w) if (re.test(KEEP[k])) s += w[k]; return s; };

// ---- The body: the head without a face, and muscles you can see ----
let body = part(groups.body);
const hip = at('upperleg01.L'), knee = at('lowerleg01.L'), neck = at('neck01'), arm = at('upperarm01.L'), foot = at('foot.L'), headAt = at('head'), chin = Math.min(...body.v.filter((p, i) => bone(body.w[i], /^(head|jaw)$/) > 0.6 && Math.abs(p[0]) < 0.012 && p[2] > headAt[2] + 0.05).map((p) => p[1]));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], flat = (a, n) => add(a, n, -dot(a, n));
{
  body = clip(body, (p, w) => bone(w, /arm|clav|wrist|finger/) > 0.5 ? 1 : chin + 0.085 - 0.075 * step(headAt[2] - 0.005, headAt[2] + 0.035, p[2]) - p[1]);
  // The neck gets a little slimmer where it goes into the head.
  body.v = body.v.map((p, i) => { const k = 0.2 * step(chin - 0.035, chin + 0.06, p[1]) * bone(body.w[i], /neck|head/); return [p[0] * (1 - k), p[1], p[2] + (headAt[2] - 0.022 - p[2]) * k]; });
  // More relief: what differs from a very smooth body gets stronger. Not on the head, the hands and the feet.
  const soft = smooth(body, 14, 0.6).v; body.v = body.v.map((p, i) => add(p, sub(p, soft[i]), 0.55 * (1 - Math.min(1, bone(body.w[i], /wrist|finger|foot|toe|neck/) * 2))));
  // The shade: how much a point lies deeper than what is around it, near and further away.
  const M = normals(body), near = smooth(body, 3, 0.6).v, wide = smooth(body, 22, 0.6).v;
  body.s = body.v.map((p, i) => Math.max(0, Math.min(1, 0.68 + 95 * dot(sub(p, near[i]), M[i]) + 16 * dot(sub(p, wide[i]), M[i]))));
  body.s = smooth({ ...body, v: body.s.map((x) => [x, 0, 0]) }, 1, 0.5).v.map((x) => x[0]);
  body.n = M;
}
// ---- Where the muscles are ----
const ZONES = ['chest', 'shoulders', 'biceps', 'triceps', 'abs', 'upperback', 'lats', 'lowerback', 'glutes', 'quads', 'hamstrings', 'calves', 'neck', 'hipflexors'];
{
  const S = arm, L = at('lowerarm01.L'), Wr = at('wrist.L'), up = norm(sub(L, S)), bic = norm(flat(norm(sub(Wr, L)), up)), th = norm(sub(knee, hip)), sh = norm(sub(foot, knee)), yS = S[1], yH = hip[1];
  const between = (a, b, soft, x) => step(a - soft, a + soft, x) * (1 - step(b - soft, b + soft, x));
  body.z = body.v.map((q, i) => {
    const p = [Math.abs(q[0]), q[1], q[2]], n = [q[0] < 0 ? -body.n[i][0] : body.n[i][0], body.n[i][1], body.n[i][2]], w = body.w[i], x = p[0], y = p[1], z = {};
    const armW = bone(w, /upperarm|lowerarm|wrist|finger/), legW = bone(w, /upperleg|lowerleg|foot|toe/), front = step(-0.15, 0.3, n[2]), back = step(-0.15, 0.3, -n[2]), a = sub(p, S), ta = dot(a, up) / len(sub(L, S)), ra = norm(flat(a, up)), bi = dot(ra, bic);
    const delt = step(0.17, 0.12, len(a)) * step(-0.045, 0.015, dot(a, norm([1, -0.15, 0]))) * (1 - step(0.34, 0.5, ta)) * step(-0.62, -0.3, dot(n, norm([0.9, 0.5, 0])) ), onArm = step(0.25, 0.7, armW);
    z.shoulders = delt;
    z.biceps = onArm * between(0.3, 0.97, 0.09, ta) * step(-0.05, 0.4, bi) * (1 - delt * 0.8);
    z.triceps = onArm * between(0.22, 0.9, 0.09, ta) * step(0.05, -0.4, bi) * (1 - delt * 0.8);
    const T = (1 - onArm) * (1 - delt) * (1 - step(0.45, 0.8, legW)) * (y > neck[1] + 0.075 ? 0 : 1);
    z.chest = T * front * between(yS - 0.145 - 0.01 * step(0.02, 0.1, x), yS + 0.045, 0.02, y) * step(0.0, 0.012, x);
    z.abs = T * front * between(yH + 0.03, yS - 0.17, 0.025, y) * (1 - 0.65 * step(0.06, 0.1, x));
    const dia = 0.115 * step(yS - 0.33, yS - 0.02, y) + 0.018; // the diamond of the trapezius, narrow at the bottom
    z.upperback = T * Math.max(back * between(yS - 0.3, yS + 0.13, 0.03, y) * (1 - step(dia - 0.012, dia + 0.03, x)), step(0.2, 0.55, n[1]) * between(yS + 0.03, yS + 0.13, 0.02, y) * back);
    z.lats = T * step(0.25, -0.12, n[2]) * between(yS - 0.35, yS - 0.09, 0.035, y) * step(dia - 0.005, dia + 0.03, x);
    z.lowerback = T * back * between(yH + 0.1, yS - 0.32, 0.03, y) * (1 - step(0.07, 0.115, x));
    const g = (1 - onArm) * Math.max(step(0.15, -0.35, n[2]) * between(yH - 0.095, yH + 0.1, 0.025, y), step(0.4, 0.7, n[0]) * step(0.75, 0.25, n[2]) * between(yH - 0.075, yH + 0.115, 0.03, y)); z.glutes = g;
    const tt = dot(sub(p, hip), th) / len(sub(knee, hip)), ts = dot(sub(p, knee), sh) / len(sub(foot, knee)), onLeg = step(0.3, 0.7, legW);
    z.quads = onLeg * between(0.12, 0.93, 0.06, tt) * step(-0.12, 0.3, n[2] + 0.35 * n[0]) * (1 - g);
    z.hamstrings = onLeg * between(0.24, 0.96, 0.05, tt) * step(0.05, 0.4, -n[2] - 0.2 * n[0]) * (1 - g);
    z.calves = onLeg * between(0.07, 0.66, 0.07, ts) * step(-0.05, 0.4, -n[2] + 0.15 * Math.abs(n[0]));
    z.neck = (1 - onArm) * between(neck[1] - 0.01, neck[1] + 0.115, 0.02, y) * bone(w, /neck|spine01|head|clav/);
    z.hipflexors = front * between(yH - 0.07, yH + 0.09, 0.03, y) * between(0.03, 0.15, 0.02, x);
    const l = ZONES.map((k, j) => [j + 1, z[k]]).filter((e) => e[1] > 0.02).sort((u, v) => v[1] - u[1]).slice(0, 2); while (l.length < 2) l.push([0, 0]);
    return [l[0][0], Math.round(l[0][1] * 255), l[1][0], Math.round(l[1][1] * 255)];
  });
}
/** clip() makes new points on the cut: they take the muscles and the shade of the nearest old point. */
const rest = (m, from) => { const cell = new Map(), key = (p) => p.map((x) => Math.round(x * 40)).join(); from.v.forEach((p, i) => { const k = key(p); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); });
  const best = m.v.map((p) => { let b = -1, d = 9; const c = p.map((x) => Math.round(x * 40)); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of cell.get([c[0] + x, c[1] + y, c[2] + z].join()) || []) { const e = len(sub(p, from.v[i])); if (e < d) { d = e; b = i; } } return b; });
  return { ...m, z: best.map((i) => from.z[i]), s: best.map((i) => from.s[i]), n: best.map((i) => from.n[i]) }; };

// ---- Skin and close-fitting shorts ----
const sock = foot[1] + 0.055, shoeTop = foot[1] + 0.015, waist = (p) => hip[1] + 0.088 + 0.012 * step(0, 0.12, Math.abs(p[0])), legEnd = (p) => knee[1] + 0.2 + 0.12 * (Math.abs(p[0]) - hip[0]);
const short = (p, w) => Math.min(waist(p) - p[1], p[1] - legEnd(p), bone(w, /finger|wrist|arm/) > 0.05 ? -1 : 1);
const SKIN = hex('B4BFD6'), SHORTS = hex('27376A');
const skin0 = clip(body, (p, w) => Math.min(0.012 - short(p, w), p[1] - (foot[1] - 0.01))), under = (m) => { const N = normals(m); return { ...m, v: m.v.map((p, i) => add(p, N[i], -0.005 * step(-0.003, 0.003, short(p, {})))) }; }, skinM = under(rest(skin0, body)); paint(skinM, SKIN, { normal: skinM.n });
const pants = rest(clip(body, (p, w) => short(p, w)), body); paint({ ...rest(cloth(smooth(pants, 2, 0.4), () => 0.0045, 0.006), body) }, SHORTS);

// ---- A smooth head, like a figure in a shop window: from the chin to the top, each slice with its width, front and back ----
{
  const high = 1.762 - chin, z0 = headAt[2] + 0.008, N = 34, M = 40, m = { v: [], w: [], f: [] };
  const curve = (l) => (t) => { let i = 0; while (i < l.length - 2 && t > l[i + 1][0]) i++; const P = (k) => l[Math.max(0, Math.min(l.length - 1, k))], a = P(i), b = P(i + 1), h = b[0] - a[0], u = (t - a[0]) / h, d = (k) => (P(k + 1)[1] - P(k - 1)[1]) / ((P(k + 1)[0] - P(k - 1)[0]) || 1), u2 = u * u, u3 = u2 * u; return a[1] * (2 * u3 - 3 * u2 + 1) + d(i) * h * (u3 - 2 * u2 + u) + b[1] * (3 * u2 - 2 * u3) + d(i + 1) * h * (u3 - u2); };
  const wide = curve([[0, 0.03], [0.05, 0.043], [0.13, 0.0535], [0.25, 0.061], [0.4, 0.0665], [0.55, 0.0725], [0.7, 0.0745], [0.82, 0.069], [0.92, 0.053], [0.975, 0.032], [1, 0.0]]);
  const front = curve([[0, 0.066], [0.05, 0.08], [0.12, 0.084], [0.24, 0.083], [0.34, 0.0885], [0.46, 0.0872], [0.53, 0.0862], [0.62, 0.0868], [0.74, 0.082], [0.86, 0.062], [0.95, 0.034], [1, 0]]);
  const rear = curve([[0, -0.03], [0.07, -0.05], [0.16, -0.07], [0.28, -0.088], [0.42, -0.1], [0.56, -0.107], [0.7, -0.104], [0.82, -0.087], [0.92, -0.056], [0.975, -0.03], [1, 0]]);
  for (let i = 0; i <= N; i++) { const t = i / N, q = 1 - (1 - t) ** 1.25, w = wide(q), F = front(q), B = rear(q), mid = (F + B) / 2 - 0.004;
    for (let j = 0; j < M; j++) { const a = j / M * 2 * Math.PI, x = w * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.92, c = Math.cos(a), nose = 0.013 * Math.exp(-((x / 0.0105) ** 2)) * step(0.27, 0.335, q) * (1 - step(0.35, 0.56, q)) * (c > 0 ? 1 : 0); m.v.push([x, chin + q * high, z0 + mid + (c > 0 ? F - mid : mid - B) * Math.sign(c) * Math.abs(c) ** 0.95 + nose]); m.w.push({ [KEEP.indexOf('head')]: 1 }); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const n = (j + 1) % M, a = i * M + j, b = i * M + n; m.f.push([a, b, a + M], [b, b + M, a + M]); }
  for (let j = 1; j < M - 1; j++) m.f.push([0, j + 1, j]);
  paint({ ...m, s: m.v.map((p) => 0.84 - 0.3 * step(chin + 0.02, chin - 0.002, p[1])) }, SKIN);
}

// ---- Shoes: slices from the heel to the toes, flat below ----
for (const s of [1, -1]) {
  const S = s > 0 ? 'L' : 'R', f = at('foot.' + S), t = at('toe1-1.' + S), x0 = f[0], toes = body.v.filter((p) => p[0] * s > 0 && p[1] < f[1]), back = Math.min(...toes.map((p) => p[2])) - 0.008, tip = Math.max(...toes.map((p) => p[2])) + 0.012;
  const turn = (Math.atan2(t[0] - f[0], t[2] - f[2])) * 0.9, N = 28, M = 22, shoe = { v: [], w: [], f: [] }, sole = { v: [], w: [], f: [] }, k1 = KEEP.indexOf('foot.' + S), k2 = KEEP.indexOf('toe1-1.' + S), k0 = KEEP.indexOf('lowerleg02.' + S);
  const L = tip - back, wide = (u) => 0.036 + 0.016 * step(0.25, 0.72, u) - 0.006 * step(0.2, 0.45, u) * step(0.7, 0.45, u), closing = (u) => Math.sqrt(Math.max(0, 1 - Math.max(0, (0.13 - u) / 0.13) ** 2.4)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - 0.8) / 0.2) ** 2.2));
  const high = (u) => u < 0.36 ? shoeTop + 0.02 : 0.058 + (shoeTop + 0.02 - 0.058) * (1 - step(0.34, 0.74, u));
  const place = (x, y, u) => { const z = back + u * L, dz = z - f[2]; return [x0 + (x + 0.004 * s) * Math.cos(turn) + dz * Math.sin(turn), y, f[2] + dz * Math.cos(turn) - x * Math.sin(turn)]; };
  const weigh = (u, y) => { const q = step(0.62, 0.78, u); return { [k1]: 1 - q, [k2]: q }; };
  const slices = (m, bottom, h, w, close) => {
    for (let i = 0; i <= N; i++) { const u = i / N, c = Math.max(0.02, closing(u)), hh = (h(u) - bottom) * (close ? 0.35 + 0.65 * Math.sqrt(c) : 1), ww = w(u) * c; for (let j = 0; j < M; j++) { const a = j / M * 2 * Math.PI, cx = Math.cos(a), cy = Math.sin(a), e = cy > 0 ? 0.85 : 0.35; m.v.push(place(Math.sign(cx) * Math.abs(cx) ** (cy > 0 ? 0.9 : 0.5) * ww * (cy > 0 && close ? 1 - 0.28 * cy ** 2 * step(0.7, 0.3, u) : 1), bottom + hh * (0.42 + (cy > 0 ? 0.58 : 0.42) * Math.sign(cy) * Math.abs(cy) ** e), u)); m.w.push(weigh(u)); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const n = (j + 1) % M, a = i * M + j, b = i * M + n, c = a + M, d = b + M; m.f.push([a, b, c], [b, d, c]); }
    for (const [i, r] of [[0, 1], [N, 0]]) for (let j = 1; j < M - 1; j++) m.f.push(r ? [i * M, i * M + j + 1, i * M + j] : [i * M, i * M + j, i * M + j + 1]);
  };
  slices(shoe, 0.014, high, (u) => wide(u), true); slices(sole, 0, () => 0.026, (u) => wide(u) + 0.004, false);
  paint(shoe, hex('F4F6FB')); paint(sole, hex('3C6CF0'));
  // The sock, from the ankle into the shoe.
  const ankle = clip(body, (p) => p[0] * s < 0 ? -1 : Math.min(sock + 0.012 - p[1], p[1] - foot[1] + 0.015)); paint(cloth(smooth(ankle, 3), () => 0.004), hex('F2F4F9'));
}

// ---- The file: a short text with the skeleton, then the numbers ----
const n = out.v.length, T = out.f.length, box = 1.1; if (n > 65535) throw Error('too many points: ' + n);
const pos = new Int16Array(n * 3), nor = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), col = new Uint8Array(n * 4), zone = new Uint8Array(n * 4), idx = new Uint16Array(T * 3);
for (let i = 0; i < n; i++) {
  for (let k = 0; k < 3; k++) { pos[i * 3 + k] = Math.round((out.v[i][k] - (k === 1 ? 0.9 : 0)) / box * 32767); nor[i * 4 + k] = Math.round(out.n[i][k] * 127); col[i * 4 + k] = Math.round(out.c[i][k]); }
  col[i * 4 + 3] = Math.round(out.s[i] * 255); zone.set(out.z[i], i * 4);
  const l = Object.entries(out.w[i]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, x) => a + x[1], 0) || 1; let left = 255;
  l.forEach(([b, w], k) => { si[i * 4 + k] = +b; sw[i * 4 + k] = k ? Math.round(w / s * 255) : 0; if (k) left -= sw[i * 4 + k]; }); sw[i * 4] = left; if (!l.length) throw Error('no weight');
}
out.f.forEach((t, i) => idx.set(t, i * 3));
const r4 = (p) => p.map((x) => Math.round(x * 1e4) / 1e4);
const skeleton = { bones: bones.map((b) => ({ n: b.n, p: b.p, at: r4(b.at) })), end: Object.fromEntries(Object.entries(end).map(([k, v]) => [k, r4(v)])) };
const head = Buffer.from(JSON.stringify({ n, t: T, box, up: 0.9, zones: ZONES, ...skeleton })), pad = Buffer.alloc((4 - (head.length + 4) % 4) % 4, 32), size4 = Buffer.alloc(4); size4.writeUInt32LE(head.length + pad.length);
writeFileSync(new URL('../vendor/person.bin', import.meta.url), Buffer.concat([size4, head, pad, ...[pos, new Uint8Array((4 - n * 6 % 4) % 4), nor, si, sw, col, zone, idx].map((a) => Buffer.from(a.buffer))]));
console.log('points', n, 'triangles', T, 'bones', bones.length);
if (process.argv[3]) for (const b of bones) if (!/finger[2-5]/.test(b.n)) { const c = bones.find((x) => bones[x.p] === b); console.log(b.n.padEnd(13), 'at', r4(b.at).join(' ').padEnd(24), 'points to', c ? norm(sub(c.at, b.at)).map((x) => x.toFixed(2)).join(' ') : '-'); }
