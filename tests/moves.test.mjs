// The movements of the 3D person: node --test tests/moves.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import '../plan.js';
import '../body3d.js';
import '../moves.js';

const P = globalThis.EasyPlan, E = globalThis.EasyBody, M = globalThis.EasyMoves, ids = Object.keys(M.ALL);
const file = readFileSync(new URL('../vendor/person.bin', import.meta.url)), size = file.readUInt32LE(0), head = JSON.parse(file.subarray(4, 4 + size));
const B = E.make(head.bones, head.end), id = B.id, US = Array.from({ length: 21 }, (_, i) => Math.min(0.9999, i / 20));

// Every third point of the skin and clothes, to look for the lowest one.
const N = head.n, at0 = 4 + size, wAt = at0 + N * 6 + (4 - N * 6 % 4) % 4 + N * 4, points = [];
for (let i = 0; i < N; i += 3) {
  const p = [0, 1, 2].map((k) => file.readInt16LE(at0 + (i * 3 + k) * 2) / 32767 * head.box + (k === 1 ? head.up : 0));
  points.push([0, 1, 2, 3].filter((k) => file[wAt + N * 4 + i * 4 + k]).map((k) => { const b = file[wAt + i * 4 + k]; return [b, file[wAt + N * 4 + i * 4 + k] / 255, E.sub(p, head.bones[b].at)]; }));
}
const lowest = (b) => { const up = b.q.map((q) => E.rot(E.inv(q), [0, 1, 0])); let m = 9; for (const l of points) { let y = 0; for (const [k, w, v] of l) y += w * (b.p[k][1] + E.dot(up[k], v)); if (y < m) m = y; } return m; };

const range = (id0, from, to) => US.map((u) => M.body(B, id0, from + (to - from) * u));
const spread = (l) => Math.max(...l.map((p) => E.len(E.sub(p, l[0]))));
const palm = (b, s) => E.add(b.p[id['wrist.' + s]], E.rot(b.q[id['wrist.' + s]], B.side[s].hand), 0.08);

test('every exercise in plan.js has a movement, a view and its words', () => {
  assert.deepEqual(P.EX.map((e) => e.id).filter((x) => !M.ALL[x]), []);
  assert.deepEqual(ids.filter((x) => !P.BY[x]), []);
  for (const x of ids) { assert.match(M.ALL[x].view, /^(side|front|corner)$/, x); if (!M.ALL[x].loop) assert.ok(M.ALL[x].words.length >= 2, x); }
});

test('hands and feet reach their place: at most 2 cm away', () => {
  for (const x of ids) for (const right of [false, true]) for (const u of US) for (const [k, v] of Object.entries(M.body(B, x, u, right).miss || {})) assert.ok(v < 0.02, `${x} ${k} at ${u}: ${(v * 100).toFixed(1)} cm`);
});

test('feet and hands that must not move stay within 2 cm', () => {
  const feet = ['chest-press', 'chest-fly', 'wall-push-up', 'lat-pulldown', 'seated-row', 'supported-row', 'band-row', 'shoulder-press', 'rear-fly', 'band-rotation', 'biceps-curl', 'triceps-pushdown', 'glute-bridge', 'pallof-press', 'chair-squat', 'band-pull-apart', 'db-floor-press', 'db-row', 'db-curl', 'db-side-raise', 'db-goblet-squat', 'rowing', 'neck-stretch', 'shoulder-stretch', 'chest-stretch', 'triceps-stretch', 'hip-stretch', 'cat-cow', 'child-pose', 'calf-stretch', 'plank', 'incline-push-up', 'knee-push-up'];
  const hands = ['wall-push-up', 'incline-push-up', 'knee-push-up', 'leg-press', 'leg-extension', 'leg-curl', 'hip-abduction', 'bike', 'stairs', 'cat-cow', 'child-pose', 'calf-stretch', 'chest-stretch', 'glute-bridge'];
  for (const x of feet) for (const s of ['L', 'R']) { const d = spread(range(x, 0, 1).map((b) => b.p[id['foot.' + s]])); assert.ok(d < 0.02, `${x} foot ${s}: ${(d * 100).toFixed(1)} cm`); }
  for (const x of hands) for (const s of ['L', 'R']) { const d = spread(range(x, 0, 1).map((b) => palm(b, s))); assert.ok(d < 0.02, `${x} hand ${s}: ${(d * 100).toFixed(1)} cm`); }
  // One foot on the ground: the working side is left.
  for (const [x, p] of [['standing-leg-lift', 'foot.R'], ['quad-stretch', 'foot.R'], ['db-row', 'wrist.R'], ['bird-dog', 'wrist.R'], ['bird-dog', 'foot.L'], ['clamshell', 'foot.R'], ['side-leg-lift', 'foot.R'], ['knee-hug', 'foot.R']]) { const d = spread(range(x, 0, 1).map((b) => b.p[id[p]])); assert.ok(d < 0.02, `${x} ${p}: ${(d * 100).toFixed(1)} cm`); }
});

test('nothing goes under the floor', () => {
  for (const x of ids) for (const right of [false, true]) for (const u of US.filter((_, i) => i % 2 === 0)) { const y = lowest(M.body(B, x, u, right)); assert.ok(y > -0.025, `${x} at ${u}: ${(y * 100).toFixed(1)} cm`); }
});

test('elbows and knees never bend the wrong way', () => {
  // The hinge of a joint, compared with where it would be if the arm or leg only swung there from the hip or shoulder.
  const JOINTS = [['upperleg02.', 'lowerleg01.', 'thigh', 'shin', 'knee', 'root', 75], ['upperarm02.', 'lowerarm01.', 'up', 'fore', 'hinge', 'clavicle.', 110]];
  for (const x of ids) for (const right of [false, true]) for (const u of US) {
    const b = M.body(B, x, u, right);
    for (const s of ['L', 'R']) for (const [upper, lower, d1, d2, h, from, most] of JOINTS) {
      const S = B.side[s], q1 = b.q[id[upper + s]], q2 = b.q[id[lower + s]], a = E.rot(q1, S[d1]), c = E.rot(q2, S[d2]), hinge = E.rot(q2, S[h]), base = b.q[id[from === 'root' ? from : from + s]];
      const bend = Math.atan2(E.dot(E.cross(a, c), hinge), E.dot(a, c)) * 180 / Math.PI, swung = E.rot(E.mul(E.aim(E.rot(base, S[d1]), a), base), S[h]), twist = Math.acos(Math.max(-1, Math.min(1, E.dot(swung, E.rot(q1, S[h]))))) * 180 / Math.PI;
      assert.ok(bend > -3 && bend < 160, `${x} ${lower}${s} at ${u}: bends ${bend.toFixed(0)}°`);
      if (E.dot(E.rot(base, S[d1]), a) > -0.3) assert.ok(twist < most, // an arm over the head has no clear start to compare with
        `${x} ${upper}${s} at ${u}: turned ${twist.toFixed(0)}°`);
    }
  }
});

test('the right side is the mirror of the left side', () => {
  for (const x of ids) for (const u of [0, 0.5, 0.9999]) {
    const l = M.body(B, x, u), r = M.body(B, x, u, true);
    for (const b of head.bones) { const o = b.n.endsWith('.L') ? b.n.slice(0, -1) + 'R' : b.n.endsWith('.R') ? b.n.slice(0, -1) + 'L' : b.n, p = l.p[id[b.n]], q = r.p[id[o]]; assert.ok(E.len(E.sub([-p[0], p[1], p[2]], q)) < 0.015, `${x} ${b.n} at ${u}`); }
  }
});

test('arms and legs keep their length', () => {
  for (const x of ids) for (const u of US) { const b = M.body(B, x, u); for (const [p, q] of [['upperleg01.L', 'lowerleg01.L'], ['lowerleg01.L', 'foot.L'], ['upperarm01.L', 'lowerarm01.L'], ['lowerarm01.L', 'wrist.L']]) assert.ok(Math.abs(E.len(E.sub(b.p[id[p]], b.p[id[q]])) - E.len(E.sub(B.at(p), B.at(q)))) < 0.004, `${x} ${p} at ${u}`); }
});

test('the movement at a moment of the timer is always the same', () => {
  for (const x of ids) for (const ms of [0, 1234, 7777, 60500]) {
    const s = { mode: 'set', ms, len: M.ALL[x].loop ? 600000 : M.ALL[x].hold ? 20000 : 0, reps: 8 }, a = M.at(x, s);
    M.at(x, { mode: 'show', ms: 99 }); assert.deepEqual(M.at(x, { ...s }), a);
    assert.deepEqual(M.body(B, x, a.u, a.right).q, M.body(B, x, a.u, a.right).q);
  }
});

test('one rep: 2 seconds effort, 1 hold, 3 slowly back, and 8 seconds when slow', () => {
  const at = (ms, o = {}) => M.at('leg-press', { mode: 'set', ms, reps: 8, ...o });
  assert.deepEqual([0, 1999, 2000, 2999, 3000, 5999, 6000].map((t) => at(t).word), ['Push', 'Push', 'Hold', 'Hold', 'Slowly back', 'Slowly back', 'Push']);
  assert.equal(at(0).u, 0); assert.equal(at(2500).u, 1); assert.deepEqual([at(12000).rep, at(12000).of], [3, 8]);
  assert.deepEqual([0, 3000, 4000, 7999, 8000].map((t) => at(t, { slow: true }).word), ['Push', 'Hold', 'Slowly back', 'Slowly back', 'Push']);
  assert.equal(at(47999).over, undefined); assert.equal(at(48000).word, 'Tap Done when you finish'); assert.equal(at(900000).u, 0);
  // The speed changes in the middle of rep 3: the count goes on.
  assert.equal(at(14000, { slow: true, from: { ms: 14000, n: 2 } }).rep, 3); assert.equal(at(22000, { slow: true, from: { ms: 14000, n: 2 } }).rep, 4);
  // Going down first: the slow part comes first.
  assert.deepEqual([0, 3000, 4000].map((t) => M.at('chair-squat', { mode: 'set', ms: t, reps: 8 }).word), ['Slowly down', 'Hold', 'Stand up']);
});

test('the time left in a set of reps, at the speed of the person', () => {
  const left = (x, ms, o) => M.at(x, { mode: 'set', ms, reps: 8, ...o }).left / 1000;
  assert.deepEqual([0, 17000, 47000, 48000, 90000].map((t) => left('leg-press', t)), [48, 31, 1, 0, 0]);
  assert.equal(left('leg-press', 0, { slow: true }), 64); assert.equal(left('clamshell', 0), 96); // left and right
  assert.equal(left('leg-press', 14000, { slow: true, from: { ms: 14000, n: 2 } }), 48); // slower from rep 3
  assert.equal(left('leg-press', 5000, { reps: 0 }), 0); assert.equal(M.at('leg-press', { mode: 'show', ms: 5000, reps: 8 }).left, 0);
});

test('left and right', () => {
  const at = (x, ms, o) => M.at(x, { mode: 'set', ms, reps: 8, ...o });
  assert.deepEqual([at('clamshell', 0).side, at('clamshell', 48000).side, at('clamshell', 48000).rep, !!at('clamshell', 95999).over, !!at('clamshell', 96000).over], ['left', 'right', 1, false, true]);
  assert.deepEqual([0, 6000, 12000].map((t) => [at('step-up', t).side, at('step-up', t).rep]), [['left', 1], ['right', 1], ['left', 2]]);
  assert.equal(at('hip-stretch', 5000, { len: 40000, both: true }).right, false); assert.equal(at('hip-stretch', 25000, { len: 40000, both: true }).right, true);
  assert.equal(at('hip-stretch', 5000, { len: 20000, right: true }).right, true);
});

test('cardio is slower in the first and the last minute, and rest ends in the start position', () => {
  const m = M.ALL.walk, len = 600000, v = (t) => M.turns(m, t + 1000, len) - M.turns(m, t, len);
  assert.ok(v(10000) < v(300000) * 0.8 && v(590000 - 2000) < v(300000) * 0.8); assert.ok(Math.abs(v(100000) - v(400000)) < 1e-9);
  assert.equal(M.at('leg-press', { mode: 'rest', ms: 1, left: 6000 }).stand, true); assert.equal(M.at('leg-press', { mode: 'rest', ms: 1, left: 4000 }).stand, false);
});

test('the person, the code and the movements are 1.5 MB at most', () => {
  const all = ['body3d.js', 'moves.js', 'coach3d.js', 'vendor/three-easyfit.js', 'vendor/person.bin'].reduce((n, f) => n + readFileSync(new URL('../' + f, import.meta.url)).length, 0);
  assert.ok(all < 1.5e6, String(all));
});

test('the check for 3D opens one 3D context and closes it', () => {
  let open = 0, made = 0;
  const w = { document: { createElement: () => ({ getContext: () => (made++, open++, { getExtension: () => ({ loseContext: () => open-- }) }) }) } };
  w.window = w; vm.runInNewContext(readFileSync(new URL('../coach3d.js', import.meta.url), 'utf8'), w);
  for (let i = 0; i < 50; i++) assert.equal(w.EasyCoach3D.can(), true);
  assert.deepEqual([made, open], [1, 0]);
});
