// Makes vendor/person.bin, the 3D person, from MakeHuman's core files (CC0). You only need this to change how the person looks.
// Run: node tools/make-person.mjs <folder>, with these files from github.com/makehumancommunity/makehuman (makehuman/data):
//   3dobjs/base.obj, rigs/default.mhskel, rigs/default_weights.mhw, and from targets/macrodetails: caucasian-male-young,
//   universal-male-young-averagemuscle-averageweight, universal-male-young-maxmuscle-averageweight, and from targets/expression/units/caucasian:
//   mouth-corner-puller, eye-left-opened-up, eye-right-opened-up (.target).
// The clothes, shoes, hair and face are made here, from the shape of the body.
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
for (const [f, k] of [['caucasian-male-young', 1], ['universal-male-young-averagemuscle-averageweight', 0.45], ['universal-male-young-maxmuscle-averageweight', 0.55], ['mouth-corner-puller', 0.5], ['eye-left-opened-up', 0.45], ['eye-right-opened-up', 0.45]])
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
const out = { v: [], n: [], w: [], c: [], f: [] };
function paint(m, color, flat) {
  const n = normals(m), base = out.v.length;
  m.v.forEach((p, i) => { out.v.push(p); out.n.push(flat ? flat(p, n[i]) : n[i]); out.w.push(m.w[i]); out.c.push(typeof color === 'function' ? color(p, m.w[i]) : color); });
  m.f.forEach((t) => out.f.push(t.map((i) => i + base)));
}
const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
const bone = (w, re) => { let s = 0; for (const k in w) if (re.test(KEEP[k])) s += w[k]; return s; };

// ---- Clothes, from the shape of the body ----
const body = part(groups.body), hip = at('upperleg01.L'), knee = at('lowerleg01.L'), chest = at('spine01'), neck = at('neck01'), arm = at('upperarm01.L'), foot = at('foot.L'), headAt = at('head'), crown = 1.76;
const front = (p) => p[2] > neck[2] - 0.02;
const tank = (p) => {
  const x = Math.abs(p[0]), hem = p[1] - (hip[1] + 0.035);
  // The arm holes: a round line around each shoulder. The neck: a deep round line in front, a higher one at the back.
  const hole = x < arm[0] - 0.042 ? 1 : (arm[0] - 0.042 + 0.0 + 0.05 * step(arm[1] - 0.03, arm[1] - 0.16, p[1])) - x;
  const round = Math.hypot(x / 0.088, (p[1] - (neck[1] + 0.055)) / (front(p) ? 0.15 : 0.085)) - 1;
  return Math.min(hem, hole * 2, round * 0.1, p[1] > neck[1] + 0.09 ? -1 : 1);
};
const shorts = (p, w) => Math.min(hip[1] + 0.085 - p[1], p[1] - (knee[1] + 0.085), bone(w, /finger|wrist|arm/) > 0.05 ? -1 : 1);
const sock = foot[1] + 0.055, shoeTop = foot[1] + 0.015;
/** What goes under other clothes lies a little deeper, so it never comes through. */
const under = (m, deep) => { const n = normals(m); return { ...m, v: m.v.map((p, i) => add(p, n[i], -deep(p))) }; };
const shirt = cloth(smooth(clip(body, tank), 26), (p) => 0.007 + 0.006 * step(hip[1] + 0.2, hip[1] + 0.05, p[1]));
const pants = under(cloth(smooth(clip(body, shorts), 10), (p) => 0.004 + 0.02 * step(hip[1] - 0.02, knee[1] + 0.09, p[1])), (p) => 0.018 * step(hip[1] + 0.03, hip[1] + 0.055, p[1]));
// ---- Skin: only what the clothes do not cover ----
const skin = under(clip(body, (p, w) => Math.max(...[-tank(p) + 0.022, 0].slice(0, 1), -1) > 0 && -shorts(p, w) + 0.03 > 0 ? Math.min(-tank(p) + 0.022, -shorts(p, w) + 0.03, p[1] - (foot[1] - 0.01)) : -0.01), (p) => 0.02 * step(0.001, 0.014, tank(p)));

// ---- Hair, brows and eyes ----
const eye = [0, 1, 2].map((k) => groups['helper-l-eye'].flat().reduce((a, i) => a + V[i][k], 0) / groups['helper-l-eye'].flat().length);
const hairLine = (p) => {
  const a = Math.atan2(p[0], p[2] - headAt[2]), side = Math.abs(a); // 0: the front, pi: the back
  const line = side < 0.75 ? eye[1] + 0.062 - 0.012 * (side / 0.75) ** 2 : side < 1.25 ? eye[1] + 0.05 - 0.05 * step(0.75, 1.25, side) : side < 1.75 ? eye[1] - 0.0 : eye[1] - 0.085 * step(1.75, 2.3, side);
  return p[1] - line;
};
const HAIR = hex('4A2F22'), SKIN = hex('E3A57E'), BLUE = hex('1F9FE0'), NAVY = hex('1D2F5E');
const scalp = clip(body, (p, w) => bone(w, /^(head|neck03)$/) < 0.5 ? -1 : hairLine(p));
const hair = cloth(smooth(scalp, 4), (p) => 0.004 + 0.016 * step(eye[1] + 0.0, crown - 0.01, p[1]) + 0.004 * step(0.03, 0.09, p[2] - headAt[2]) , 0.01);
const browLine = (p) => { const x = Math.abs(p[0]) - eye[0], y = eye[1] + 0.0185 + 0.004 * Math.cos(x * 60) - 0.05 * Math.max(0, x) ** 1.2; return p[2] < eye[2] - 0.01 || Math.abs(x) > 0.02 ? -1 : 0.0033 * (1 - Math.max(0, x / 0.03)) - Math.abs(p[1] - y); };
const brows = clip(body, (p, w) => bone(w, /^head$/) < 0.5 ? -1 : browLine(p));
const lipAt = joint(sk.bones['oris05'].tail);

paint(skin, (p) => {
  const lip = Math.max(0, 1 - Math.hypot(p[0] / 0.024, (p[1] - lipAt[1]) / 0.0085)) * (p[2] > lipAt[2] - 0.015 ? 1 : 0), cheek = Math.max(0, 1 - Math.hypot((Math.abs(p[0]) - 0.042) / 0.024, (p[1] - eye[1] + 0.036) / 0.02)) * (p[2] > headAt[2] + 0.03 ? 1 : 0);
  return mix(mix(SKIN, hex('C4705C'), Math.min(1, lip * 1.6) * 0.75), hex('E08E70'), cheek * 0.35);
});
paint(shirt, BLUE); paint(pants, NAVY); paint(hair, HAIR);
paint({ ...brows, v: brows.v.map((p, i) => add(p, normals(brows)[i], 0.0012)) }, HAIR);
for (const s of ['l', 'r']) {
  const m = part(groups[`helper-${s}-eye`]), c = m.v.reduce((a, p) => add(a, p), [0, 0, 0]).map((x) => x / m.v.length), k = m.v.map(() => ({ [KEEP.indexOf('head')]: 1 }));
  const R = Math.max(...m.v.map((p) => len(sub(p, c)))), ball = (r, col, f) => { const q = { v: [], w: [], f: [] }, N = 20; for (let i = 0; i <= 8; i++) for (let j = 0; j < N; j++) { const a = f * i / 8, b = j / N * 2 * Math.PI; q.v.push(add(c, [Math.sin(a) * Math.cos(b) * r, Math.sin(a) * Math.sin(b) * r, Math.cos(a) * r])); q.w.push(k[0]); if (i) { const n = (j + 1) % N; q.f.push([(i - 1) * N + j, i * N + j, i * N + n], [(i - 1) * N + j, i * N + n, (i - 1) * N + n]); } } paint(q, col); };
  ball(R * 0.98, hex('F6F4F0'), 1.6); ball(R * 1.0, hex('5A3B25'), 0.46); ball(R * 1.012, hex('15100C'), 0.2);
}
// ---- Shoes: slices from the heel to the toes, flat below ----
for (const s of [1, -1]) {
  const S = s > 0 ? 'L' : 'R', f = at('foot.' + S), t = at('toe1-1.' + S), x0 = f[0], toes = [...bodyIds].map((i) => V[i]).filter((p) => p[0] * s > 0 && p[1] < f[1]), back = Math.min(...toes.map((p) => p[2])) - 0.008, tip = Math.max(...toes.map((p) => p[2])) + 0.012;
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
  paint(shoe, (p) => hex('F7F8FB')); paint(sole, hex('C9D2E4'));
  // The sock, from the ankle into the shoe.
  const ankle = clip(body, (p) => p[0] * s < 0 ? -1 : Math.min(sock + 0.012 - p[1], p[1] - foot[1] + 0.015)); paint(cloth(smooth(ankle, 3), () => 0.004), hex('F2F4F9'));
}

// ---- The file: a short text with the skeleton, then the numbers ----
const n = out.v.length, T = out.f.length, box = 1.1; if (n > 65535) throw Error('too many points: ' + n);
const pos = new Int16Array(n * 3), nor = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), col = new Uint8Array(n * 4), idx = new Uint16Array(T * 3);
for (let i = 0; i < n; i++) {
  for (let k = 0; k < 3; k++) { pos[i * 3 + k] = Math.round((out.v[i][k] - (k === 1 ? 0.9 : 0)) / box * 32767); nor[i * 4 + k] = Math.round(out.n[i][k] * 127); col[i * 4 + k] = Math.round(out.c[i][k]); }
  const l = Object.entries(out.w[i]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, x) => a + x[1], 0) || 1; let left = 255;
  l.forEach(([b, w], k) => { si[i * 4 + k] = +b; sw[i * 4 + k] = k ? Math.round(w / s * 255) : 0; if (k) left -= sw[i * 4 + k]; }); sw[i * 4] = left; if (!l.length) throw Error('no weight');
}
out.f.forEach((t, i) => idx.set(t, i * 3));
const r4 = (p) => p.map((x) => Math.round(x * 1e4) / 1e4);
const skeleton = { bones: bones.map((b) => ({ n: b.n, p: b.p, at: r4(b.at) })), end: Object.fromEntries(Object.entries(end).map(([k, v]) => [k, r4(v)])) };
const head = Buffer.from(JSON.stringify({ n, t: T, box, up: 0.9, ...skeleton })), pad = Buffer.alloc((4 - (head.length + 4) % 4) % 4, 32), size4 = Buffer.alloc(4); size4.writeUInt32LE(head.length + pad.length);
writeFileSync(new URL('../vendor/person.bin', import.meta.url), Buffer.concat([size4, head, pad, ...[pos, new Uint8Array((4 - n * 6 % 4) % 4), nor, si, sw, col, idx].map((a) => Buffer.from(a.buffer))]));
console.log('points', n, 'triangles', T, 'bones', bones.length);
if (process.argv[3]) for (const b of bones) if (!/finger[2-5]/.test(b.n)) { const c = bones.find((x) => bones[x.p] === b); console.log(b.n.padEnd(13), 'at', r4(b.at).join(' ').padEnd(24), 'points to', c ? norm(sub(c.at, b.at)).map((x) => x.toFixed(2)).join(' ') : '-'); }
