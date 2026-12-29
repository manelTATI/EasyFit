/*
 * The 58 exercises for the 3D person, as data: where the hips, hands and feet are at the start and the finish, and what stands around the person.
 * The written steps in plan.js are the source, never the exercise pictures (their license does not allow that).
 *
 * Meters. The person looks to z, x is to their left, y is up, and the floor is 0. A position (see body3d.js):
 *   hips: the middle between the hip joints. turn, back, head: degrees [forward, to the left side, turn to the left].
 *   hand: at (a point) with elbow (where the elbow points), or dir + far (straight at a direction), or up + fore (directions of both parts of the arm), or on (holds a bone).
 *   foot: at (the floor under the ankle) with up (heel off the floor) and tip, or ankle, or thigh + shin (directions).
 * An exercise: { a: start, b: finish } or { keys: [[time 0 to 1, position]] }, view, words, and gear.
 *   down: the way to the finish is the slow part. sides: all reps left, then right. alt: left and right in turn. hold: stay there. loop: cardio.
 */
globalThis.EasyMoves = (function (E) {
  'use strict';
  var M = {}, PI = Math.PI;
  // ---- Small helpers for the data ----
  function flip(v) { return [-v[0], v[1], v[2]]; }
  function flipSide(o) {
    var r = {}, k; for (k in o) r[k] = o[k];
    ['at', 'dir', 'up', 'fore', 'elbow', 'palm', 'fingers', 'bent', 'thigh', 'shin', 'knee', 'ankle'].forEach(function (n) { if (Array.isArray(o[n])) r[n] = flip(o[n]); });
    if (o.tip) r.tip = [o.tip[0], -(o.tip[1] || 0), -(o.tip[2] || 0)];
    if (o.on) r.on = { b: other(o.on.b), of: o.on.of && other(o.on.of), o: flip(o.on.o || [0, 0, 0]) };
    return r;
  }
  function other(n) { return typeof n !== 'string' ? n : n === 'L' ? 'R' : n === 'R' ? 'L' : n.replace(/\.(L|R)$/, function (m, s) { return s === 'L' ? '.R' : '.L'; }).replace(/^(hand|ankle|foot|knee|elbow)(L|R)$/, function (m, a, s) { return a + (s === 'L' ? 'R' : 'L'); }); }
  function bendFlip(b) { return b && [b[0], -(b[1] || 0), -(b[2] || 0)]; }
  /** Left and right change places. */
  function mirror(p) {
    var r = {}, k; for (k in p) r[k] = p[k];
    r.hips = flip(p.hips); r.turn = bendFlip(p.turn); r.back = bendFlip(p.back); r.head = bendFlip(p.head); if (p.q) r.q = [p.q[0], -p.q[1], -p.q[2], p.q[3]];
    r.L = { hand: flipSide(p.R.hand), foot: flipSide(p.R.foot) }; r.R = { hand: flipSide(p.L.hand), foot: flipSide(p.L.foot) };
    if (p.pts) { r.pts = {}; for (k in p.pts) r.pts[k] = flip(p.pts[k]); }
    return r;
  }
  /** The same on both sides. */
  function sym(o, hand, foot) { o.L = { hand: hand, foot: foot }; o.R = { hand: flipSide(hand), foot: flipSide(foot) }; return o; }
  function pose(o, lh, rh, lf, rf) { o.L = { hand: lh, foot: lf }; o.R = { hand: flipSide(rh), foot: flipSide(rf || lf) }; return o; } // right-side data is written as if it were left
  function deg(d) { return d * PI / 180; }
  /** A handle on a lever that turns around the joint [y, z] with length r: x across, z forward. The hand then moves on that arc. */
  function onArc(p, r, x, z, down) { return { at: [x, p[0] + (down ? -1 : 1) * Math.sqrt(r * r - (z - p[1]) * (z - p[1])), z], piv: p }; }
  /** The ankle when the heel is u degrees up and the ball of the foot stays at z: [y, z]. */
  function ankle(u, z) { return [0.02 + 0.082 * Math.cos(deg(u)) + 0.139 * Math.sin(deg(u)), z - 0.139 * Math.cos(deg(u)) + 0.082 * Math.sin(deg(u))]; }
  /** A straight body from the ankles (or knees), t degrees away from standing. */
  function line(from, t, l) { return { hips: [0, from[0] + l * Math.cos(deg(t)), from[1] + l * Math.sin(deg(t))], turn: [t, 0, 0] }; }

  // ---- What stands around the person ----
  // box: { at, size, tip, c }. rod (round) and beam (square tube): { a, b }. disc: a weight or wheel. stack: a tower with weights that go up. belt: the running belt.
  // bell and grip: held in a hand. A point can be [x, y, z], 'handL', 'hands', { b: bone, o: offset }, { pt: name } or { of: point, o: offset, y: this height }.
  function box(at, size, c, tip, more) { return Object.assign({ s: 'box', at: at, size: size, c: c || 'frame', tip: tip || 0 }, more); }
  function rod(a, b, r, c, more) { return Object.assign({ s: 'rod', a: a, b: b, r: r || 0.014, c: c || 'steel' }, more); }
  function beam(a, b, w, c, more) { return Object.assign({ s: 'beam', a: a, b: b, w: w || 0.055, c: c || 'frame' }, more); }
  function disc(at, r, w, more) { return Object.assign({ s: 'disc', at: at, r: r, w: w, c: 'plate' }, more); }
  /** The weights of a machine: a tower at x, z. lift: how far the weights go up. turn: degrees. */
  function stack(x, z, lift, h, more) { return Object.assign({ s: 'stack', at: [x, 0, z], lift: lift, h: h || 1.36, turn: 0 }, more); }
  function both(f) { return f(1, 'L').concat(f(-1, 'R')); }
  function off(p, x, y, z) { return { of: p, o: [x, y, z] }; }
  function bone(n, x, y, z) { return { b: n, o: [x, y, z] }; }
  /** The steel feet of a machine: one long beam and some across. */
  function feet(z0, z1, cross, more) { return [beam([0, 0.03, z0], [0, 0.03, z1], 0.06, 'frame', more)].concat(cross.map(function (c) { return beam([-c[1], 0.03, c[0]], [c[1], 0.03, c[0]], 0.06, 'frame', more); })); }
  /** A seat with a back pad. y: height of the seat, z: where the hips are, lean: degrees back. */
  function seat(y, lean, back) {
    var l = [box([0, y - 0.045, 0.1], [0.38, 0.09, 0.42], 'blue', 0, { r: 0.035 }), beam([0, y - 0.09, 0.06], [0, 0.05, 0.06])];
    if (back !== false) { var t = deg(lean || 0), h = back || 0.62, d = 0.165, m = [0, y + 0.08 + h / 2 * Math.cos(t), -d - h / 2 * Math.sin(t)]; l.push(box(m, [0.32, h, 0.08], 'blue', -(lean || 0), { r: 0.035 }), beam([0, 0.05, -d - 0.13], [0, y + h * 0.8, -d - 0.1 - h * 0.6 * Math.sin(t)])); }
    return l;
  }
  function wall(z) { return [box([0, 1.1, z + 0.03], [1.5, 2.2, 0.06], 'wall', 0, { fit: 0 })]; }
  function sideWall(x) { return [box([x + (x > 0 ? 0.03 : -0.03), 1.1, 0], [0.06, 2.2, 1.3], 'wall', 0, { fit: 0 })]; }
  function mat(z, l, w) { return [box([0, 0.006, z], [w || 0.75, 0.012, l || 1.9], 'mat', 0, { fit: 0 })]; }
  /** A pole on a round foot, where a band is tied. */
  function pole(x, z, h, more) { return [rod([x, 0.02, z], [x, h, z], 0.022, 'frame', more), rod([x, 0, z], [x, 0.035, z], 0.17, 'plate', more), rod([x, h - 0.02, z], [x, h + 0.02, z], 0.03, 'blue', more)]; }
  var BELLS = both(function (z, s) { return [{ s: 'bell', hand: s }]; }), GRIPS = both(function (z, s) { return [{ s: 'grip', hand: s }]; });
  /** A lever on each side: from a joint of the machine at p to a handle that lies across. */
  function levers(p, out) { return both(function (z, s) { var h = 'hand' + s, end = off(h, z * out, 0, 0); return [rod(off(h, z * -0.075, 0, 0), end, 0.017, 'dark'), beam([z * p[0], p[1], p[2]], end, 0.042), rod([z * (p[0] - 0.04), p[1], p[2]], [z * (p[0] + 0.04), p[1], p[2]], 0.042, 'steel')]; }); }
  /** The arms of a fly machine: they turn around a joint above the shoulders and hang down to the hands. */
  function flyArms(y, z0) { return both(function (z, s) { var h = 'hand' + s, top = { of: h, o: [0, 0, 0], y: y }; return [rod([z * 0.2, y - 0.04, z0], [z * 0.2, y + 0.09, z0], 0.04, 'steel'), beam([z * 0.2, y, z0], top, 0.045), rod(top, off(h, 0, 0.07, 0), 0.016), rod(off(h, 0, 0.075, 0), off(h, 0, -0.075, 0), 0.019, 'dark')]; }); }

  // ---- Positions many exercises share ----
  var SIT = 0.53;
  function flatFoot(x, z, out) { return { at: [x, 0, z], out: out == null ? 8 : out, knee: [0.12, 0, 1] }; }
  var sitFoot = { at: [0.15, 0, 0.4], out: 8, knee: [0.1, 0.4, 1] };
  function sit(more, hand, foot) { return sym(Object.assign({ hips: [0, SIT, 0], turn: [-4, 0, 0], back: [2, 0, 0], head: [2, 0, 0] }, more), hand, foot || sitFoot); }
  function stand(more, hand, foot) { return sym(Object.assign({ hips: [0, 0.94, 0], turn: [0, 0, 0], back: [0, 0, 0], head: [0, 0, 0] }, more), hand, foot || flatFoot(0.13, 0)); }
  var hang = { up: [0.16, -1, -0.02], fore: [0.1, -1, 0.2], elbow: [0.3, 0, -1], palm: [-1, 0, 0.15], grip: 0.22 }; // arms down, relaxed
  var kneeFoot = { ankle: [0.11, 0.075, -0.42], tip: [166, 0, 0], out: 0, knee: [0, -0.4, 1] }; // on the knees, the feet behind
  function press(hands) { return Object.assign({ flat: 0.08, fingers: [0, 0, 1], palm: [0, -1, 0], grip: 0.03, elbow: [0.7, 0.1, -1] }, hands); }
  var PUSH = ['Push', 'Hold', 'Slowly back'], PULL = ['Pull', 'Hold', 'Slowly back'], LIFT = ['Lift', 'Hold', 'Slowly down'], DOWN = ['Slowly down', 'Hold', 'Push up'];

  // ---- Chest ----
  (function () {
    var p = [0.16, 0.3], h = function (z, more) { return Object.assign(onArc(p, 0.8, 0.3, z), { palm: [0, -1, 0.05], grip: 0.9 }, more); };
    M['chest-press'] = { view: 'corner', yaw: 46, words: PUSH, gear: seat(0.44, 4).concat(feet(-0.72, 0.36, [[0.3, 0.48], [-0.72, 0.24]]), levers([0.44, 0.16, 0.3], 0.14), [stack(0, -0.6, 0.3)]),
      a: sit({ back: [0, 0, 0] }, h(0.185, { elbow: [1, -0.55, -0.6], forth: -8 })), b: sit({ head: [3, 0, 0] }, h(0.6, { elbow: [1, -0.5, -0.2], forth: 4 })) };
  })();
  M['chest-fly'] = { view: 'front', yaw: 24, words: ['Close', 'Hold', 'Slowly open'], gear: seat(0.44, 4).concat(feet(-0.72, 0.3, [[0.3, 0.26], [-0.72, 0.24]]), flyArms(1.45, 0.02), [beam([0, 0.5, -0.3], [0, 1.5, -0.3]), beam([-0.23, 1.5, -0.28], [0.23, 1.5, -0.28]), beam([0.2, 1.5, -0.28], [0.2, 1.5, 0.05], 0.045), beam([-0.2, 1.5, -0.28], [-0.2, 1.5, 0.05], 0.045), stack(0, -0.62, 0.3, 1.5)]),
    a: sit({ back: [-2, 0, 0] }, { dir: [1, -0.1, 0.24], far: 0.92, elbow: [0, -0.4, -1], palm: [0, 0, 1], grip: 0.8, forth: -10 }), b: sit({ head: [4, 0, 0] }, { dir: [-0.24, -0.1, 1], far: 0.92, elbow: [1, -0.45, 0], palm: [-1, 0, 0.1], grip: 0.8, forth: 6 }) };
  (function () {
    var hand = { at: [0.27, 1.32, 0.815], flat: 0.08, fingers: [0, 1, 0], palm: [0, 0, 1], elbow: [0.8, -1, -0.3], grip: 0 }, f = flatFoot(0.12, 0, 4);
    M['wall-push-up'] = { view: 'side', down: 1, words: ['Slowly in', 'Hold', 'Push'], gear: wall(0.85), a: sym(line([0.094, 0.02], 13, 0.853), hand, f), b: sym(line([0.094, 0.02], 22.5, 0.853), hand, f) };
    var u = ankle(52, 0), h2 = press({ at: [0.25, 0.47, 1.3], fingers: [0, 0.1, 1] }), f2 = { at: [0.1, 0, -0.139], up: 52, out: 2 };
    M['incline-push-up'] = { view: 'side', down: 1, words: DOWN, gear: [box([0, 0.4, 1.46], [1.15, 0.1, 0.32], 'blue', 0, { r: 0.04 }), beam([-0.4, 0.33, 1.46], [0.4, 0.33, 1.46])].concat(both(function (z) { return [beam([z * 0.4, 0.35, 1.46], [z * 0.4, 0.03, 1.46]), beam([z * 0.4, 0.03, 1.24], [z * 0.4, 0.03, 1.68])]; })),
      a: sym(line(u, 57, 0.853), h2, f2), b: sym(line(u, 67, 0.853), h2, f2) };
    var h3 = press({ at: [0.27, 0.038, 0.8] }), back = { ankle: [0.1, 0.085, -0.425], tip: [166, 0, 0], out: 0, knee: [0, -1, 0.3] };
    M['knee-push-up'] = { view: 'side', down: 1, words: DOWN, gear: mat(0.35, 1.9), a: sym(line([0.085, 0], 58, 0.42), h3, back), b: sym(line([0.092, 0], 74, 0.42), h3, back) };
  })();
  var LIE = 0.105, lieFoot = { at: [0.14, 0, 0.4], out: 4, knee: [0, 1, 0.25] };
  function lie(more, hand, foot) { return sym(Object.assign({ hips: [0, LIE, 0], turn: [-90, 0, 0], back: [0, 0, 0], head: [6, 0, 0] }, more), hand, foot || lieFoot); }
  var armsFlat = { dir: [0.35, -0.1, 1], far: 0.97, elbow: [0.8, -0.8, 0], palm: [0, -1, 0], grip: 0.1 };
  M['db-floor-press'] = { view: 'corner', words: PUSH, gear: mat(-0.2, 1.9).concat(BELLS), a: lie({}, { at: [0.42, 0.378, -0.33], elbow: [0.7, -1, 0.35], palm: [0, 0, 1], grip: 0.95 }), b: lie({}, { at: [0.2, 0.68, -0.43], elbow: [1, -0.2, 0.3], palm: [0, 0, 1], grip: 0.95 }) };

  // ---- Back ----
  M['lat-pulldown'] = { view: 'corner', yaw: 142, words: PULL, gear: seat(0.44, 0, false).concat(feet(-0.12, 0.86, [[-0.1, 0.24], [0.66, 0.3]]), [
    rod(off('handL', 0.13, 0, 0), off('handR', -0.13, 0, 0), 0.016, 'steel'), rod(off('handL', 0.12, 0, 0), off('handL', 0.22, -0.07, 0), 0.016), rod(off('handR', -0.12, 0, 0), off('handR', -0.22, -0.07, 0), 0.016), rod('hands', [0, 1.95, 0.13], 0.005, 'dark'),
    rod([-0.24, 0.665, 0.25], [0.24, 0.665, 0.25], 0.055, 'blue'), beam([0, 0.66, 0.25], [0, 0.66, 0.5], 0.04), beam([0, 0.05, 0.5], [0, 2, 0.5]), beam([0, 2, 0.08], [0, 2, 0.86]), disc([0, 1.96, 0.19], 0.055, 0.03), disc([0, 1.96, 0.78], 0.055, 0.03), stack(0, 0.8, 0.46, 1.97)]),
    a: sit({ turn: [-4, 0, 0], head: [-10, 0, 0] }, { at: [0.36, 1.53, 0.12], elbow: [1, -0.6, 0.2], palm: [0, 0, 1], grip: 0.95, shrug: 6 }), b: sit({ turn: [-13, 0, 0], back: [-6, 0, 0], head: [4, 0, 0] }, { at: [0.36, 1.05, 0.13], elbow: [0.4, -1, -0.3], palm: [0, 0, 1], grip: 0.95, bent: [0, 1.2, 0], shrug: -8, forth: -8 }) };
  (function () {
    var f = { at: [0.12, 0.34, 0.9], tip: [-78, 0, 0], out: 4, knee: [0.05, 1, 0.1] }, s = function (hand, t, b) { return sym({ hips: [0, 0.45, 0], turn: [t, 0, 0], back: [b, 0, 0], head: [-t, 0, 0] }, hand, f); };
    M['seated-row'] = { view: 'side', yaw: 108, words: PULL, gear: feet(-0.3, 1.42, [[-0.28, 0.24], [0.75, 0.24]]).concat([box([0, 0.32, 0.02], [0.32, 0.09, 0.74], 'blue', 0, { r: 0.035 }), beam([0, 0.28, -0.22], [0, 0.05, -0.22]), beam([0, 0.28, 0.28], [0, 0.05, 0.28]), box([0, 0.38, 0.935], [0.5, 0.32, 0.03], 'plate', -12), beam([0, 0.4, 0.96], [0, 0.05, 1.0]),
      rod(off('handL', 0, 0.06, 0), off('handL', 0, -0.06, 0), 0.018, 'dark'), rod(off('handR', 0, 0.06, 0), off('handR', 0, -0.06, 0), 0.018, 'dark'), rod(off('handL', 0, 0, 0.0), off('hands', 0, 0, 0.13), 0.011), rod(off('handR', 0, 0, 0.0), off('hands', 0, 0, 0.13), 0.011), rod(off('hands', 0, 0, 0.13), [0, 0.68, 1.2], 0.005, 'dark'), disc([0, 0.68, 1.24], 0.055, 0.03), beam([0, 0.05, 1.24], [0, 0.72, 1.24]), stack(0, 1.42, 0.3)]),
      a: s({ at: [0.075, 0.8, 0.55], elbow: [0.5, -1, -0.4], palm: [-1, 0, 0], grip: 0.9, forth: 8 }, 7, 5), b: s({ at: [0.085, 0.7, 0.24], elbow: [0.3, -0.35, -1], palm: [-1, 0, 0], grip: 0.9, forth: -16 }, -5, -4) };
    var t = function (hand, more) { return sit(Object.assign({ turn: [6, 0, 0], hips: [0, SIT, -0.02] }, more), hand, { at: [0.2, 0, 0.3], out: 14, knee: [0.4, 0.4, 1] }); }, pad = [box([0, 0.9, 0.235], [0.24, 0.36, 0.08], 'blue', 6, { r: 0.035 }), beam([0, 0.88, 0.27], [0, 0.05, 0.42])], pv = [0.12, 0.55], g = function (z, more) { return Object.assign(onArc(pv, 0.77, 0.24, z), { palm: [-1, 0, 0], grip: 0.9 }, more); };
    M['supported-row'] = { view: 'side', yaw: 118, words: PULL, gear: seat(0.44, 0, false).concat(feet(-0.12, 0.92, [[-0.1, 0.24], [0.55, 0.38]]), pad, both(function (z, s) { var h = 'hand' + s, end = off(h, z * 0.09, -0.085, 0); return [rod(off(h, 0, 0.065, 0), off(h, 0, -0.085, 0), 0.018, 'dark'), rod(off(h, 0, -0.085, 0), end, 0.018), beam([z * 0.33, 0.12, 0.55], end, 0.042), rod([z * 0.29, 0.12, 0.55], [z * 0.37, 0.12, 0.55], 0.042)]; }), [stack(0, 0.92, 0.3)]),
      a: t(g(0.6, { elbow: [0.5, -1, -0.4], forth: 8 })), b: t(g(0.2, { elbow: [0.3, -0.25, -1], forth: -16 }), { back: [-4, 0, 0] }) };
    M['rear-fly'] = { view: 'corner', yaw: 150, words: ['Open', 'Hold', 'Slowly back'], gear: seat(0.44, 0, false).concat(feet(-0.12, 0.7, [[-0.1, 0.24], [0.68, 0.24]]), pad, flyArms(1.45, 0.06), [beam([0, 0.05, 0.5], [0, 1.5, 0.5]), beam([-0.23, 1.5, 0.48], [0.23, 1.5, 0.48]), beam([0.2, 1.5, 0.48], [0.2, 1.5, 0.03], 0.045), beam([-0.2, 1.5, 0.48], [-0.2, 1.5, 0.03], 0.045), stack(0, 0.78, 0.3, 1.5)]),
      a: t({ dir: [-0.12, -0.06, 1], far: 0.93, elbow: [1, -0.35, 0], palm: [-1, 0, 0], grip: 0.9, forth: 6 }), b: t({ dir: [1, -0.04, 0.02], far: 0.93, elbow: [0, -0.35, -1], palm: [0, 0, 1], grip: 0.9, forth: -16 }, { back: [-3, 0, 0] }) };
  })();
  function band(b) { return both(function (z, s) { return [rod('hand' + s, [z * b[0], b[1], b[2]], 0.007, 'band')]; }).concat(GRIPS); }
  M['band-row'] = { view: 'side', words: PULL, yaw: 112, gear: band([0, 1.2, 1.2]).concat(pole(0, 1.22, 1.45)),
    a: stand({ hips: [0, 0.93, -0.02], turn: [6, 0, 0], head: [-5, 0, 0] }, { at: [0.15, 1.23, 0.55], elbow: [0.5, -1, -0.4], palm: [-1, 0, 0], grip: 0.9, forth: 8 }), b: stand({ hips: [0, 0.93, -0.02], turn: [3, 0, 0], back: [-4, 0, 0] }, { at: [0.23, 1.14, 0.17], elbow: [0.25, -0.35, -1], palm: [-1, 0, 0], grip: 0.9, forth: -16 }) };
  (function () {
    var body = { hips: [0, 0.885, 0], turn: [76, 0, 0], back: [4, 0, 0], head: [-14, 0, 0] }, rest = { at: [0.19, 0.42, 0.45], flat: 0.08, fingers: [0, 0, 1], palm: [0, -1, 0], elbow: [0.6, 0, -1], grip: 0.05 }, leg = { at: [0.2, 0, -0.02], out: 8, knee: [0.1, 0, 1] }, kneel = { ankle: [0.13, 0.5, -0.42], tip: [166, 0, 0], out: 0, knee: [0, -0.3, 1] };
    M['db-row'] = { view: 'side', sides: 1, words: ['Pull', 'Hold', 'Slowly down'], gear: [box([-0.16, 0.375, 0.08], [0.28, 0.09, 1.15], 'blue', 0, { flip: 1, r: 0.035 }), beam([-0.16, 0.34, -0.36], [-0.16, 0.05, -0.36], 0.055, 'frame', { flip: 1 }), beam([-0.16, 0.34, 0.52], [-0.16, 0.05, 0.52], 0.055, 'frame', { flip: 1 }), beam([-0.36, 0.03, -0.36], [0.04, 0.03, -0.36], 0.055, 'frame', { flip: 1 }), beam([-0.36, 0.03, 0.52], [0.04, 0.03, 0.52], 0.055, 'frame', { flip: 1 }), beam([-0.16, 0.31, -0.36], [-0.16, 0.31, 0.52], 0.05, 'frame', { flip: 1 }), { s: 'bell', hand: 'L', flip: 1 }],
      a: pose(Object.assign({}, body), { at: [0.21, 0.42, 0.44], elbow: [0.1, 0.3, -1], palm: [-1, 0, 0], grip: 0.95 }, rest, leg, kneel), b: pose(Object.assign({}, body), { at: [0.24, 0.77, 0.16], elbow: [0.2, 1, -0.5], palm: [-1, 0, 0], grip: 0.95, forth: -8 }, rest, leg, kneel) };
  })();

  // ---- Shoulders and arms ----
  (function () {
    var h = function (y, x, more) { var p = [1.2, -0.62], r = 0.714; return Object.assign({ at: [x, y, p[1] + Math.sqrt(r * r - (y - p[0]) * (y - p[0]))], piv: p, palm: [0, 0, 1], grip: 0.9 }, more); };
    M['shoulder-press'] = { view: 'front', yaw: 34, words: ['Push', 'Hold', 'Slowly down'], gear: seat(0.44, 4).concat(feet(-0.86, 0.3, [[0.3, 0.26], [-0.86, 0.26]]), levers([0.44, 1.2, -0.62], 0.12), [beam([-0.44, 1.2, -0.62], [0.44, 1.2, -0.62]), beam([0, 0.05, -0.62], [0, 1.2, -0.62]), beam([0, 0.8, -0.33], [0, 0.8, -0.62], 0.05), stack(0, -0.82, 0.34, 1.3)]),
      a: sit({}, h(1.1, 0.36, { elbow: [0.6, -1, 0.1] })), b: sit({ back: [0, 0, 0] }, h(1.6, 0.27, { elbow: [1, -0.3, 0.2], shrug: 5 })) };
  })();
  M['band-rotation'] = { view: 'front', sides: 1, words: ['Turn out', 'Hold', 'Slowly back'], yaw: 16, gear: [rod('handL', [-0.72, 1.12, 0.22], 0.008, 'band', { flip: 1 }), { s: 'grip', hand: 'L', flip: 1 }].concat(pole(-0.74, 0.22, 1.3, { flip: 1 })),
    a: pose({ hips: [0, 0.94, 0] }, { up: [0.12, -1, 0.05], fore: [-0.8, 0.02, 0.62], elbow: [0, -1, 0], palm: [-0.6, 0, -0.8], grip: 0.9 }, hang, flatFoot(0.13, 0)), b: pose({ hips: [0, 0.94, 0] }, { up: [0.12, -1, 0.05], fore: [0.72, 0.02, 0.68], elbow: [0, -1, 0], palm: [-0.7, 0, 0.72], grip: 0.9 }, hang, flatFoot(0.13, 0)) };
  M['band-pull-apart'] = { view: 'front', words: PULL, gear: [rod('handL', 'handR', 0.007, 'band')].concat(GRIPS),
    a: stand({}, { dir: [0.02, -0.08, 1], far: 0.95, elbow: [0.6, -1, 0], palm: [0, -1, 0], grip: 0.9 }), b: stand({}, { dir: [1, -0.06, 0.14], far: 0.95, elbow: [0, -0.6, -1], palm: [0, -1, 0], grip: 0.9, forth: -10 }) };
  M['db-side-raise'] = { view: 'front', words: LIFT, gear: BELLS, a: stand({}, { dir: [0.2, -1, 0.06], far: 0.96, elbow: [0.4, 0, -1], palm: [-1, 0, 0], grip: 0.95 }), b: stand({}, { dir: [1, -0.06, 0.12], far: 0.96, elbow: [0, -0.3, -1], palm: [0, -1, 0], grip: 0.95 }) };
  (function () {
    var b = function (fore) { return sit({ turn: [7, 0, 0], hips: [0, SIT, -0.06], head: [6, 0, 0] }, { up: [0.0, -0.72, 0.7], fore: fore, elbow: [0, -1, -0.3], palm: 'flex', grip: 0.9 }, { at: [0.2, 0, 0.32], out: 12, knee: [0.4, 0.4, 1] }); };
    M['biceps-curl'] = { view: 'side', yaw: 62, words: ['Curl up', 'Hold', 'Slowly down'], gear: seat(0.44, 0, false).concat(feet(-0.12, 0.86, [[-0.1, 0.24], [0.42, 0.24]]), [box([0, 0.775, 0.2], [0.54, 0.38, 0.08], 'blue', -44, { r: 0.035 }), beam([0, 0.74, 0.24], [0, 0.05, 0.42]), rod(off('handL', 0.12, 0, 0), off('handR', -0.12, 0, 0), 0.017, 'dark'), stack(0, 0.86, 0.34)], both(function (z, s) { var j = off(bone('lowerarm01.' + s, 0, 0, 0), z * 0.12, 0, 0); return [beam(j, off('hand' + s, z * 0.12, 0, 0), 0.036), rod(off(bone('lowerarm01.' + s, 0, 0, 0), z * 0.09, 0, 0), off(bone('lowerarm01.' + s, 0, 0, 0), z * 0.15, 0, 0), 0.042), beam([z * 0.32, 0.79, 0.31], [z * 0.2, 0.72, 0.27], 0.04)]; })),
      a: b([0, -0.5, 0.87]), b: b([0, 0.9, 0.3]) };
  })();
  M['triceps-pushdown'] = { view: 'side', yaw: 62, words: ['Push down', 'Hold', 'Slowly up'], gear: [rod(off('handL', 0.07, 0, 0), off('handR', -0.07, 0, 0), 0.016, 'dark'), rod('hands', [0, 1.94, 0.43], 0.005, 'dark'), beam([0, 0.05, 0.62], [0, 2, 0.62]), beam([0, 2, 0.34], [0, 2, 0.94]), disc([0, 1.96, 0.48], 0.055, 0.03), disc([0, 1.96, 0.86], 0.055, 0.03), stack(0, 0.9, 0.36, 1.97)].concat(feet(0.45, 0.9, [[0.5, 0.34], [0.9, 0.24]])),
    a: stand({ turn: [7, 0, 0], head: [-3, 0, 0] }, { up: [0.03, -1, 0.1], fore: [-0.14, 0.2, 1], elbow: [0, 0, -1], palm: 'ext', grip: 0.9 }), b: stand({ turn: [9, 0, 0], back: [2, 0, 0], head: [-5, 0, 0] }, { up: [0.03, -1, 0.03], fore: [-0.08, -1, 0.16], elbow: [0, 0, -1], palm: 'ext', grip: 0.9, shrug: -4 }) };
  M['db-curl'] = { view: 'corner', words: ['Curl up', 'Hold', 'Slowly down'], gear: BELLS, a: stand({}, { up: [0.14, -1, 0.02], fore: [0.14, -1, 0.16], elbow: [0, 0, -1], palm: [0, 0, 1], grip: 0.95 }), b: stand({}, { up: [0.12, -1, 0.08], fore: [0.05, 0.86, 0.5], elbow: [0, 0, -1], palm: 'flex', grip: 0.95 }) };

  // ---- Legs ----
  (function () {
    var hold = { at: [0.27, 0.4, 0.04], elbow: [0.6, 0.2, -1], palm: [-1, 0, 0], grip: 0.9 }, t = deg(18), leg = function (d) { return { ankle: [0.14, 0.4 + d * Math.sin(t), d * Math.cos(t)], tip: [-92, 0, 0], out: 6, knee: [0.1, 1, 0] }; };
    var lp = function (d) { return sym({ hips: [0, 0.4, 0], turn: [-38, 0, 0], back: [8, 0, 0], head: [16, 0, 0] }, hold, leg(d)); };
    M['leg-press'] = { view: 'side', yaw: 72, words: PUSH, fit: [[0, 0, 1.2], [0, 0.95, 1.12]], gear: feet(-0.98, 1.2, [[-0.95, 0.24], [0.1, 0.24], [1.18, 0.24]]).concat([box([0, 0.285, 0.05], [0.4, 0.09, 0.36], 'blue', -8, { r: 0.035 }), box([0, 0.62, -0.35], [0.38, 0.74, 0.09], 'blue', -38, { r: 0.035 }), box([0, 0.93, -0.6], [0.26, 0.17, 0.08], 'blue', -38, { r: 0.035 }), beam([0, 0.25, 0.05], [0, 0.05, 0.05]), beam([0, 0.56, -0.38], [0, 0.05, -0.5]),
      box({ of: 'feet', o: [0, 0.09, 0.12] }, [0.58, 0.44, 0.035], 'plate', 2), beam({ of: 'feet', o: [0, 0.02, 0.15] }, { of: 'feet', o: [0, -0.21, 0.15] }, 0.05), beam([0.17, 0.2, 0.36], [0.17, 0.47, 1.18], 0.04, 'steel'), beam([-0.17, 0.2, 0.36], [-0.17, 0.47, 1.18], 0.04, 'steel'), box({ of: 'feet', o: [0, -0.21, 0.15] }, [0.44, 0.06, 0.18], 'frame', -18, { r: 0.02 }), beam([-0.2, 0.47, 1.18], [0.2, 0.47, 1.18]), beam([0, 0.05, 1.18], [0, 0.47, 1.18]), beam([-0.2, 0.2, 0.36], [0.2, 0.2, 0.36]), beam([0, 0.05, 0.36], [0, 0.2, 0.36]), stack(0, -0.86, 0.2)], both(function (z) { return [rod([z * 0.27, 0.42, 0.1], [z * 0.27, 0.42, -0.04], 0.017, 'dark'), beam([z * 0.27, 0.42, 0.1], [z * 0.27, 0.26, 0.1], 0.03), beam([z * 0.27, 0.25, 0.1], [0, 0.25, 0.1], 0.03)]; })),
      a: lp(0.6), b: lp(0.835) };
    var side = { at: [0.26, 0.55, 0.0], elbow: [0.5, 0.1, -1], palm: [-1, 0, 0], grip: 0.9 }, hold2 = both(function (z) { return [rod([z * 0.26, 0.55, 0.08], [z * 0.26, 0.55, -0.08], 0.017, 'dark'), beam([z * 0.26, 0.55, 0.08], [z * 0.2, 0.44, 0.08], 0.03)]; }), high = function (th, sh, fw, more) { return sym(Object.assign({ hips: [0, 0.62, 0], turn: [-8, 0, 0], back: [3, 0, 0], head: [5, 0, 0] }, more), side, { thigh: th, shin: sh, knee: [0, 1, 0.2], follow: fw }); };
    // One round pad across both shins, on two levers that turn at the knees.
    var roll = function (z0, y0) { var e = function (s, z) { return off(bone('lowerleg01.' + s, 0, y0, z0), z * 0.075, 0, 0); }; return [rod(e('L', 1), e('R', -1), 0.052, 'blue')].concat(both(function (z, s) { var k = [z * 0.26, 0.62, 0.43]; return [beam(k, off(bone('lowerleg01.' + s, 0, y0, z0), z * 0.13, 0, 0), 0.036), rod(off(bone('lowerleg01.' + s, 0, y0, z0), z * 0.07, 0, 0), off(bone('lowerleg01.' + s, 0, y0, z0), z * 0.15, 0, 0), 0.016), rod([z * 0.23, 0.62, 0.43], [z * 0.29, 0.62, 0.43], 0.045), beam([z * 0.23, 0.62, 0.43], [z * 0.2, 0.47, 0.2], 0.036)]; })); };
    var legBase = feet(-0.7, 0.36, [[0.34, 0.26], [-0.7, 0.24]]).concat([stack(0, -0.62, 0.3)]);
    M['leg-extension'] = { view: 'side', yaw: 66, words: ['Straighten', 'Hold', 'Slowly down'], gear: seat(0.53, 8).concat(legBase, roll(0.095, -0.35), hold2), a: high([0.04, -0.02, 1], [0, -1, -0.08], true), b: high([0.04, 0.0, 1], [0.02, -0.12, 1], -14, { back: [1, 0, 0], head: [8, 0, 0] }) };
    M['leg-curl'] = { view: 'side', yaw: 66, words: ['Pull down', 'Hold', 'Slowly up'], gear: seat(0.53, 8).concat(legBase, roll(-0.1, -0.36), hold2, [rod([-0.24, 0.745, 0.3], [0.24, 0.745, 0.3], 0.05, 'blue'), beam([0.26, 0.745, 0.3], [0.24, 0.62, 0.43], 0.03), beam([-0.26, 0.745, 0.3], [-0.24, 0.62, 0.43], 0.03)]), a: high([0.04, -0.02, 1], [0.02, -0.12, 1], -10), b: high([0.04, -0.02, 1], [0, -1, -0.38], -10, { head: [8, 0, 0] }) };
    var ab = function (x, o) { return sym({ hips: [0, SIT, 0], turn: [-6, 0, 0], back: [2, 0, 0], head: [4, 0, 0] }, Object.assign({}, side, { at: [0.26, 0.47, 0.03] }), { thigh: [x, 0.0, 1], shin: [x * 0.1, -1, -0.03], out: o, knee: [0, 1, 0.2] }); };
    M['hip-abduction'] = { view: 'front', yaw: 26, words: ['Open', 'Hold', 'Slowly close'], gear: seat(0.44, 6).concat(feet(-0.7, 0.3, [[0.3, 0.2], [-0.7, 0.24]]), [stack(0, -0.62, 0.26)], hold2.map(function (g) { return Object.assign({}, g, { a: [g.a[0], g.a[1] - 0.08, g.a[2] + 0.03], b: [g.b[0], g.b[1] - 0.08, g.b[2] + 0.03] }); }), both(function (z, s) { var k = bone('lowerleg01.' + s, z * 0.11, -0.03, -0.07); return [box(k, [0.06, 0.2, 0.2], 'blue', 0, { r: 0.028, with: 'upperleg02.' + s }), beam([z * 0.12, 0.3, 0.16], bone('lowerleg01.' + s, z * 0.15, -0.1, -0.07), 0.04), beam(bone('lowerleg01.' + s, z * 0.15, -0.1, -0.07), bone('lowerleg01.' + s, z * 0.15, 0.0, -0.07), 0.036)]; })), a: ab(-0.03, 2), b: ab(0.62, 30) };
    var KN = { of: 'knees', o: [0, 0.11, -0.03] };
    var up = 0.12, calf = function (u, y) { return sym({ hips: [0, 0.57, 0], turn: [4, 0, 0], back: [0, 0, 0], head: [0, 0, 0] }, { at: [0.12, y + 0.17, 0.33], elbow: [0.8, -0.5, -0.5], palm: [0, -1, 0], grip: 0.8 }, { at: [0.12, up, 0.35], up: u, out: 3, knee: [0, 1, 0.4] }); };
    M['seated-calf'] = { view: 'side', words: LIFT, yaw: 66, gear: seat(0.48, 0, false).concat(feet(-0.12, 0.86, [[-0.1, 0.24], [0.8, 0.24]]), [box([0, up / 2 + 0.01, 0.52], [0.5, up - 0.02, 0.13], 'plate', 0, { r: 0.03 }), rod(off(bone('lowerleg01.L', 0, 0.115, -0.06), 0.08, 0, 0), off(bone('lowerleg01.R', 0, 0.115, -0.06), -0.08, 0, 0), 0.055, 'blue'), rod({ of: 'hands', o: [-0.2, 0, 0] }, { of: 'hands', o: [0.2, 0, 0] }, 0.017, 'dark'), beam('hands', off(KN, 0, 0.05, 0.02), 0.036), beam(off(KN, 0, 0.02, 0), [0, 0.6, 0.84], 0.045), beam([0, 0.6, 0.84], [0, 0.05, 0.84]), rod([-0.05, 0.6, 0.84], [0.05, 0.6, 0.84], 0.042), disc(off(KN, 0.15, -0.0, 0.17), 0.13, 0.045), disc(off(KN, -0.15, -0.0, 0.17), 0.13, 0.045), rod(off(KN, -0.2, 0, 0.17), off(KN, 0.2, 0, 0.17), 0.02)]), a: calf(-14, 0.61), b: calf(26, 0.68) };
  })();
  M['glute-bridge'] = { view: 'side', words: LIFT, gear: mat(-0.15, 1.9), a: lie({}, armsFlat, { at: [0.13, 0, 0.36], out: 4, knee: [0, 1, 0.25] }), b: lie({ hips: [0, 0.31, -0.045], turn: [-117, 0, 0], head: [30, 0, 0], back: [6, 0, 0] }, armsFlat, { at: [0.13, 0, 0.36], out: 4, knee: [0, 1, 0.25] }) };
  (function () {
    var body = function (n) { return { hips: [0, 0.197, 0], turn: [0, 81, 0], back: [0, 0, 0], head: [4, n || 20, 0] }; };
    var low = { dir: [0.98, -0.13, 0.12], far: 0.985, elbow: [0, 0.2, -1], palm: [0, 1, 0], grip: 0.15 }, top = { at: [-0.28, 0.052, 0.34], flat: 0.08, fingers: [-0.5, -0.1, 0.85], palm: [0, -1, 0], elbow: [1, 0.8, -0.5], grip: 0.05 };
    var bent = { thigh: [-0.66, -0.05, 0.75], shin: [-0.72, 0.03, -0.69], follow: true };
    var shell = function (k) { return pose(body(), low, top, bent, { ankle: [0.6, 0.17, 0.02], knee: k, follow: true }); };
    M.clamshell = { view: 'front', pitch: 18, sides: 1, words: ['Open', 'Hold', 'Slowly close'], gear: mat(0.1, 0.8, 2), a: mirror(shell([0, 0.06, 1])), b: mirror(shell([0.05, 1, 0.42])) };
    var lift = function (y) { return pose(body(), low, top, bent, { thigh: [1, y, 0.0], shin: [1, y, -0.03], knee: [0, 0, 1], follow: true }); };
    M['side-leg-lift'] = { view: 'front', pitch: 14, sides: 1, words: LIFT, gear: mat(0.1, 0.8, 2), a: mirror(lift(-0.07)), b: mirror(lift(0.6)) };
    var away = { dir: [0.95, 0.03, 0.16], far: 0.8, elbow: [0, -1, -0.2], fingers: [0, 1, 0], palm: [1, 0, 0], grip: 0 }, hip = { up: [0.62, -0.78, -0.12], fore: [-0.8, -0.55, 0.22], elbow: [1, 0, -0.3], palm: [-1, -0.3, 0], grip: 0.3 };
    var side = function (x, t) { return pose({ hips: [-0.03, 0.945, 0], turn: [0, t, 0], back: [0, -t, 0], head: [0, 0, 0] }, hip, away, { thigh: [x, -1, 0.02], shin: [x, -1, -0.02], out: 4, follow: true, knee: [0, 0, 1] }, flatFoot(0.08, 0, 4)); };
    M['standing-leg-lift'] = { view: 'front', sides: 1, words: LIFT, gear: sideWall(-0.67).map(function (g) { g.flip = 1; g.size = [0.05, 2.2, 0.5]; return g; }), a: side(0.03, 0), b: side(0.58, 0) };
  })();
  (function () {
    var touch = { at: [0.2, 1.3, 0.47], flat: 0.08, fingers: [0, 1, 0.1], palm: [0, 0, 1], elbow: [0.5, -1, -0.2], grip: 0.12 }, cr = function (u, y, z) { return stand({ hips: [0, y, z] }, Object.assign({}, touch, { at: [0.2, 1.3 + (y - 0.94) * 0.5, 0.47] }), { at: [0.1, 0, 0], up: u, out: 4 }); };
    M['calf-raise'] = { view: 'side', words: LIFT, gear: wall(0.5), a: cr(0, 0.94, 0.03), b: cr(32, 1.0, 0.085) };
    var forward = { dir: [-0.05, -0.05, 1], far: 0.95, elbow: [0.6, -1, 0], palm: [0, -1, 0], grip: 0.1 }, chair = [box([0, 0.415, -0.42], [0.44, 0.07, 0.42], 'blue', 0, { r: 0.03 }), box([0, 0.76, -0.66], [0.42, 0.3, 0.05], 'blue', -4, { r: 0.024 })].concat(both(function (z) { return [beam([z * 0.19, 0.38, -0.25], [z * 0.2, 0, -0.22], 0.03), beam([z * 0.19, 0.88, -0.68], [z * 0.2, 0, -0.63], 0.03)]; }));
    M['chair-squat'] = { view: 'side', down: 1, words: DOWN.slice(0, 2).concat('Stand up'), gear: chair, a: stand({}, forward, flatFoot(0.15, 0, 12)), b: stand({ hips: [0, 0.54, -0.37], turn: [36, 0, 0], back: [2, 0, 0], head: [-22, 0, 0] }, Object.assign({}, forward, { dir: [-0.05, 0.05, 1] }), flatFoot(0.15, 0, 12)) };
    var gob = { in: 'chest', at: [0.03, 1.26, 0.235], elbow: [0.35, -1, 0.25], fingers: [-0.35, 0.75, 0.3], palm: [-0.75, 0.3, -0.3], grip: 0.55 };
    M['db-goblet-squat'] = { view: 'corner', down: 1, words: DOWN.slice(0, 2).concat('Stand up'), gear: [{ s: 'bell', at: 'hands', up: 1 }], a: stand({}, gob, flatFoot(0.17, 0, 18)), b: stand({ hips: [0, 0.5, -0.24], turn: [28, 0, 0], back: [2, 0, 0], head: [-18, 0, 0] }, gob, { at: [0.17, 0, 0], out: 18, knee: [0.4, 0, 1] }) };
    var ws = function (y, z) { return stand({ hips: [0, y, -0.02], turn: [0, 0, 0] }, { dir: [0.1, -1, 0.42], far: 0.9, elbow: [0.5, 0, -1], palm: [0, -0.5, -1], grip: 0.1 }, flatFoot(0.12, z, 4)); };
    M['wall-sit'] = { view: 'side', hold: 1, words: ['Slide down', 'Hold still', 'Slide up'], gear: wall(-0.185), a: ws(0.86, 0.3), b: stand({ hips: [0, 0.57, -0.02] }, { at: [0.14, 0.7, 0.3], flat: 0.08, fingers: [0, -0.1, 1], palm: [0, -1, 0], elbow: [0.6, 0, -1], grip: 0.08 }, flatFoot(0.12, 0.42, 4)) };
    var H = 0.18, k = function (hy, hz, lx, rx, t) { return pose({ hips: [0, hy, hz], turn: [t || 0, 0, 0] }, Object.assign({}, hang), Object.assign({}, hang), Object.assign({ out: 5, knee: [0.05, 0, 1] }, lx), Object.assign({ out: 5, knee: [0.05, 0, 1] }, rx)); }, f = function (y, z, u) { return { at: [0.11, y, z], up: u || 0 }; };
    M['step-up'] = { view: 'side', alt: 1, words: ['Step up', 'Hold', 'Slowly down'], gear: [box([0, H - 0.03, 0.46], [0.8, 0.06, 0.42], 'plate', 0, { r: 0.025 }), box([0.3, (H - 0.06) / 2, 0.46], [0.14, H - 0.06, 0.38], 'blue', 0, { r: 0.02 }), box([-0.3, (H - 0.06) / 2, 0.46], [0.14, H - 0.06, 0.38], 'blue', 0, { r: 0.02 })], keys: [[0, k(0.94, 0, f(0, 0), f(0, 0))], [0.2, k(0.93, 0.02, f(0.27, 0.13, 8), f(0, 0), 3)], [0.38, k(0.92, 0.1, f(H, 0.42), f(0, 0), 8)], [0.66, k(1.0, 0.31, f(H, 0.42), f(0.1, 0.02, 34), 10)], [0.84, k(1.1, 0.4, f(H, 0.42), f(0.3, 0.2, 22), 4)], [1, k(0.94 + H, 0.42, f(H, 0.42), f(H, 0.42))]] };
  })();

  // ---- Core ----
  M['pallof-press'] = { view: 'front', yaw: 44, sides: 1, words: ['Push', 'Hold', 'Slowly back'], gear: [rod('hands', [-0.72, 1.22, 0.32], 0.005, 'dark', { flip: 1 }), disc([-0.76, 1.22, 0.32], 0.055, 0.03, { flip: 1, turn: 90 }), beam([-0.8, 0.05, 0.32], [-0.8, 1.6, 0.32], 0.06, 'frame', { flip: 1 }), beam([-0.8, 0.03, -0.05], [-0.8, 0.03, 0.65], 0.06, 'frame', { flip: 1 }), stack(-0.94, 0.32, 0.22, 1.6, { flip: 1, turn: 90 }), rod(off('hands', 0, 0.05, 0), off('hands', 0, -0.05, 0), 0.02, 'dark')],
    a: stand({ hips: [0, 0.92, 0] }, { at: [0.035, 1.2, 0.24], elbow: [1, -0.6, 0], palm: [-1, 0, 0], grip: 0.85 }, flatFoot(0.17, 0)), b: stand({ hips: [0, 0.92, 0] }, { at: [0.035, 1.22, 0.6], elbow: [1, -0.7, 0], palm: [-1, 0, 0], grip: 0.85 }, flatFoot(0.17, 0)) };
  (function () {
    var arm = { dir: [0.02, 1, 0.03], far: 0.96, elbow: [1, 0, 0.2], palm: [-1, 0, 0], grip: 0.1 }, leg = { thigh: [0.04, 1, 0.05], shin: [0, 0.03, 1], knee: [0, 1, 0], follow: true };
    M['dead-bug'] = { view: 'side', alt: 1, words: ['Slowly out', 'Hold', 'Come back'], down: 1, gear: mat(-0.1, 2.1), a: pose({ hips: [0, LIE, 0], turn: [-90, 0, 0], head: [6, 0, 0] }, arm, arm, leg), b: pose({ hips: [0, LIE, 0], turn: [-90, 0, 0], head: [6, 0, 0] }, { dir: [0.1, 0.2, -1], far: 0.97, elbow: [1, 0, 0.2], palm: [-0.4, 1, 0], grip: 0.1 }, arm, leg, { thigh: [0.03, 0.14, 1], shin: [0.02, 0.06, 1], knee: [0, 1, 0], follow: true }) };
    var four = { hips: [0, 0.495, 0], turn: [86, 0, 0], back: [0, 0, 0], head: [-4, 0, 0] }, h = press({ at: [0.18, 0.044, 0.51], elbow: [0.5, 0, -1] }), kf = Object.assign({}, kneeFoot);
    M['bird-dog'] = { view: 'side', alt: 1, words: ['Reach', 'Hold', 'Slowly back'], gear: mat(0.15, 1.9), keys: [[0, pose(Object.assign({}, four), h, h, kf)], [0.2, pose(Object.assign({}, four), Object.assign({}, h, { at: [0.18, 0.13, 0.57] }), h, kf, Object.assign({}, kf, { ankle: [0.11, 0.13, -0.45] }))], [1, pose(Object.assign({}, four), { dir: [0.05, 0.04, 1], far: 0.96, elbow: [1, 0.3, 0], palm: [-1, 0, 0], grip: 0.08 }, h, kf, { thigh: [0, 0.0, -1], shin: [0, 0.02, -1], knee: [0, -1, 0], follow: 25 })]] };
    var U = 66, an = ankle(U, 0), el = { up: [0.06, -1, 0.03], fore: [-0.25, 0.0, 1], elbow: [0, -1, 0], palm: [-1, 0, -0.2], grip: 0.8 }, ft = { at: [0.09, 0.012, -0.139], up: U, out: 0 };
    M.plank = { view: 'side', hold: 1, words: ['Lift up', 'Hold still', 'Slowly down'], gear: mat(0.82, 2.1), a: sym({ hips: [0, 0.18, an[1] + 0.86], turn: [70, 0, 0], back: [0, 0, 0], head: [-14, 0, 0] }, el, Object.assign({}, ft, { knee: [0, -1, 0.1] })), b: sym(Object.assign(line(an, 82.5, 0.853), { head: [-6, 0, 0] }), el, ft) };
    // Cat and cow: the back goes round and a little hollow; hands and knees stay.
    var cat = function (t, b, y, hd, z) { return sym({ hips: [0, y, z || 0], turn: [t, 0, 0], back: [b, 0, 0], head: [hd, 0, 0] }, h, kf); };
    M['cat-cow'] = { view: 'side', wave: 1, words: ['Breathe in, hollow', 'Breathe out, round'], gear: mat(0.15, 1.9), a: cat(62, 52, 0.5, 30, -0.01), b: cat(97, -20, 0.495, -14) };
  })();

  // ---- Stretching. a: ready, b: in the stretch. sides: left first, then right, with the timer. ----
  var STAY = ['Slowly in', 'Hold and breathe', 'Slowly back'];
  (function () {
    M['neck-stretch'] = { view: 'front', hold: 1, sides: 1, words: STAY, a: stand({}, hang), b: pose({ hips: [0, 0.94, 0], head: [2, 26, 0] }, { at: [0.03, 1.775, 0.04], elbow: [1, 0.35, 0], fingers: [-0.9, -0.42, 0], palm: [-0.3, -1, 0], grip: 0.12, shrug: -6, flat: 0.08 }, hang, flatFoot(0.13, 0)) };
    M['shoulder-stretch'] = { view: 'front', hold: 1, sides: 1, words: STAY, a: stand({}, hang), b: pose({ hips: [0, 0.94, 0], head: [0, 0, 8] }, { up: [-0.62, -0.1, 0.78], fore: [-0.97, 0.0, 0.2], elbow: [0.3, -1, 0], palm: [0, 0.1, -1], grip: 0.15, shrug: -4 }, { on: { b: 'lowerarm01.R', of: 'R', o: [-0.0, 0, 0] }, elbow: [0.5, -1, 0.1], fingers: [-0.45, 0.85, 0.1], palm: [0, -0.1, -1], grip: 0.45 }, flatFoot(0.13, 0)) };
    M['shoulder-stretch'].b.R.hand = { at: [0.055, 1.42, 0.3], elbow: [-0.4, -1, 0.25], fingers: [0.45, 0.85, -0.05], palm: [0.15, 0.1, -1], grip: 0.4 };
    var door = both(function (z) { return [box([z * 0.535, 1.05, 0.05], [0.09, 2.1, 0.12], 'wall', 0, { fit: 0 })]; }).concat([box([0, 2.13, 0.05], [1.16, 0.08, 0.12], 'wall', 0, { fit: 0 })]);
    var ch = function (z, t) { return pose({ hips: [0, 0.92, z], turn: [t, 0, 0] }, { at: [0.468, 1.68, 0.0], flat: 0.08, elbow: [1, -0.9, -0.3], fingers: [0, 1, 0], palm: [0.25, 0, 1], grip: 0.05 }, { at: [0.468, 1.68, 0.0], flat: 0.08, elbow: [1, -0.9, -0.3], fingers: [0, 1, 0], palm: [0.25, 0, 1], grip: 0.05 }, { at: [0.12, 0, 0.24], out: 4, knee: [0, 0, 1] }, { at: [0.12, 0, -0.2], out: 6, up: 10, knee: [0, 0, 1] }); };
    M['chest-stretch'] = { view: 'corner', hold: 1, words: STAY, gear: door, a: ch(-0.02, 0), b: ch(0.15, 4) };
    M['triceps-stretch'] = { view: 'front', hold: 1, sides: 1, words: STAY, a: stand({}, hang), b: pose({ hips: [0, 0.94, 0], head: [8, 0, 0] }, { up: [0.12, 1, -0.02], fore: [-0.42, -0.82, -0.4], elbow: [0, 1, 0.2], palm: [0, 0.2, 1], grip: 0.15 }, { at: [-0.13, 1.735, -0.02], elbow: [1, 0.5, 0.1], fingers: [-0.9, 0.1, -0.35], palm: [-0.2, -1, 0], grip: 0.4 }, flatFoot(0.13, 0)) };
    var K = 0.075, hs = function (t, bk) { return pose({ hips: [0, K + 0.42 * Math.cos(deg(t)), 0.42 * Math.sin(deg(t))], turn: [0, 0, 0], back: [bk, 0, 0] }, { at: [0.15, 0.66, 0.36], flat: 0.08, fingers: [-0.1, -0.2, 1], palm: [0, -1, -0.1], elbow: [0.8, 0, -1], grip: 0.15 }, { at: [0.0, 0.67, 0.36], flat: 0.08, fingers: [-0.4, -0.2, 1], palm: [0, -1, -0.1], elbow: [0.8, 0, -1], grip: 0.15 }, { at: [0.13, 0, 0.42], out: 4, knee: [0, 0.3, 1] }, { ankle: [0.11, 0.075, -0.425], tip: [166, 0, 0], out: 0, knee: [0, -0.4, 1] }); };
    M['hip-stretch'] = { view: 'side', hold: 1, sides: 1, words: STAY, gear: mat(0.05, 1.3), a: hs(3, 0), b: hs(20, -5) };
    var hm = function (y, d) { return pose({ hips: [0, LIE, 0], turn: [-90, 0, 0], head: [6, 0, 0] }, armsFlat, armsFlat, { at: [0.11, y, 0.62], tip: [-88, 0, 0], out: 0, knee: [0, 1, -0.4] }, { thigh: [0.06, 0.0, 1], shin: [0.04, -0.02, 1], knee: [0, 1, 0], out: 4, follow: -8 }); };
    M['hamstring-stretch'] = { view: 'side', hold: 1, sides: 1, words: STAY, gear: mat(-0.3, 1.9).concat([box([0.17, 0.75, 0.66], [0.3, 1.5, 0.07], 'wall', 0, { flip: 1, fit: 0 })]), a: hm(0.5), b: hm(0.745) };
    var hug = function (t, s, hand) { return pose({ hips: [0, LIE, 0], turn: [-90, 0, 0], head: [6, 0, 0] }, hand, hand, { thigh: t, shin: s, knee: [0, 1, -0.3], follow: 15 }, lieFoot); };
    M['knee-hug'] = { view: 'side', hold: 1, sides: 1, words: STAY, gear: mat(-0.15, 1.9), a: lie({}, armsFlat, lieFoot), b: hug([0.05, 0.72, -0.7], [-0.02, -0.1, 0.99], armsFlat) };
    M['knee-hug'].b.L.hand = { at: [0.15, 0.4, -0.13], elbow: [1, 0.1, 0.3], fingers: [-0.8, 0.45, 0.1], palm: [-0.1, 0.35, -1], grip: 0.4 }; M['knee-hug'].b.R.hand = { at: [0.05, 0.4, -0.12], elbow: [-1, 0.1, 0.3], fingers: [0.8, 0.45, 0.1], palm: [0.1, 0.35, -1], grip: 0.4 };
    var wide = { dir: [1, -0.09, 0.08], far: 0.97, elbow: [0, -0.7, 0.7], palm: [0, 1, 0], grip: 0.12 }, legs = { at: [0.09, 0, 0.36], out: 2, knee: [0, 1, 0.25] };
    M['back-twist'] = { view: 'front', high: 1, hold: 1, sides: 1, words: STAY, gear: mat(-0.2, 1.9, 1.9), a: lie({}, wide, legs), b: { hips: [-0.02, 0.178, 0], q: E.mul(E.turn([0, 0, 1], -52), E.bend([-97, 0, 0])), back: [0, 0, -46], head: [4, 0, -14], L: { hand: Object.assign({}, wide), foot: { thigh: [0.86, -0.02, 0.5], shin: [-0.35, 0.0, 0.93], knee: [1, 0, 0], follow: true } }, R: { hand: flipSide(wide), foot: { thigh: [0.86, -0.1, 0.5], shin: [-0.3, -0.1, 0.93], knee: [1, 0, 0], follow: true } } } };
    M['back-twist'].a.q = E.bend([-90, 0, 0]);
    var cp = function (d, tn, bk, hd) { return sym({ hips: [0, 0.075 + 0.42 * Math.cos(deg(d)), 0.05 - 0.42 * Math.sin(deg(d))], turn: [tn, 0, 0], back: [bk, 0, 0], head: [hd, 0, 0] }, press({ at: [0.18, 0.038, 0.6], elbow: [0.7, 0.1, -0.6] }), { ankle: [0.1, 0.07, -0.37], tip: [166, 0, 0], out: -6, knee: [0.2, -0.2, 1] }); };
    M['child-pose'] = { view: 'side', hold: 1, words: STAY, gear: mat(0.2, 1.9), keys: [[0, cp(0, 86, 0, -4)], [0.35, cp(20, 87, 5, -4)], [0.7, cp(42, 87, 12, -6)], [1, cp(60, 86, 17, -8)]] };
    var cs = function (z, y, t) { return pose({ hips: [0, y, z], turn: [t, 0, 0], back: [0, 0, 0] }, { at: [0.2, 1.36, 0.565], flat: 0.08, fingers: [0, 1, 0], palm: [0, 0, 1], elbow: [0.5, -1, -0.3], grip: 0 }, { at: [0.2, 1.36, 0.565], flat: 0.08, fingers: [0, 1, 0], palm: [0, 0, 1], elbow: [0.5, -1, -0.3], grip: 0 }, { at: [0.1, 0, -0.42], out: 0, knee: [0, 0, 1] }, { at: [0.1, 0, 0.16], out: 2, knee: [0, 0, 1] }); };
    M['calf-stretch'] = { view: 'side', hold: 1, sides: 1, words: STAY, gear: wall(0.6), a: cs(-0.02, 0.853, 7), b: cs(0.07, 0.8, 13) };
    var away = { dir: [0.95, 0.03, 0.2], far: 0.8, elbow: [0, -1, -0.2], fingers: [0, 1, 0], palm: [1, 0, 0], grip: 0 };
    M['quad-stretch'] = { view: 'side', hold: 1, sides: 1, words: STAY, gear: sideWall(-0.67).map(function (g) { g.flip = 1; return g; }), keys: [[0, pose({ hips: [-0.02, 0.945, 0] }, hang, away, flatFoot(0.08, 0, 4))], [0.25, pose({ hips: [-0.02, 0.945, 0] }, hang, away, { ankle: [0.09, 0.2, -0.2], tip: [30, 0, 0], out: 4, knee: [0, 0, 1] }, flatFoot(0.08, 0, 4))], [1, pose({ hips: [-0.02, 0.945, 0], turn: [2, 0, 0] }, { on: { b: 'foot.L', of: 'L', o: [0.0, -0.01, 0.075] }, elbow: [0.35, 0.2, -1], fingers: [-0.3, -0.9, 0.1], palm: [-0.5, 0, 1], grip: 0.6 }, away, { thigh: [0.0, -1, 0.0], shin: [0.02, 0.62, -0.78], knee: [0, 0, 1], follow: 38 }, flatFoot(0.08, 0, 4))]] };
  })();

  // ---- Cardio: position for a part of one round, t from 0 to 1 ----
  function wave(t) { return Math.sin(t * 2 * PI); }
  /**
   * How real people walk, run and do jumping jacks: one round in 24 moments, the left side (the right side is half a round later).
   * From the free recordings of the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), fitted to our person: README, "The 3D person".
   * Hips y and x, ankle ax ay az in mm; p: the foot down in degrees, c: the toes stay flat; u and f: upper arm and forearm x 100; pt, st, sl, l: turn of the
   * hips and shoulders, shoulders to the side, and leaning forward, in tenths of a degree.
   */
  var FLOW = {
    walk:{T:1.12,y:[918,916,917,920,926,932,936,936,933,929,925,921,918,916,917,920,926,932,936,936,933,929,925,921],x:[-23,-15,-5,5,14,21,26,29,30,31,30,28,23,15,5,-5,-14,-21,-26,-29,-30,-31,-30,-28],ax:[104,94,82,70,59,50,44,39,36,34,34,35,40,50,63,78,89,94,94,94,96,101,107,109],ay:[109,108,104,99,97,95,94,95,97,98,99,103,109,122,146,185,241,263,260,242,203,154,106,109],az:[299,255,208,161,116,69,22,-25,-72,-120,-166,-213,-258,-300,-331,-342,-323,-278,-214,-135,-43,56,163,255],p:[-27,-23,-13,-6,-3,-1,0,1,1,1,2,4,6,13,25,47,64,66,57,43,28,13,0,-15],c:[0,0,0,0,0,0,0,0,1,1,2,4,7,13,25,44,34,8,0,0,0,0,0,0],u0:[-1,-2,-2,-2,-1,1,3,6,9,11,14,15,16,16,15,13,11,9,7,5,4,2,1,-1],u1:[-99,-99,-99,-99,-99,-99,-99,-99,-99,-99,-99,-98,-98,-98,-98,-99,-99,-99,-99,-99,-99,-99,-99,-99],u2:[-15,-15,-15,-14,-12,-10,-8,-6,-3,-1,1,3,5,5,5,3,0,-1,-3,-5,-7,-10,-13,-14],f0:[11,11,11,12,12,13,14,15,15,14,14,14,15,16,17,17,17,16,16,15,14,13,13,12],f1:[-95,-96,-96,-97,-97,-96,-94,-92,-90,-87,-84,-81,-80,-80,-81,-83,-85,-87,-89,-90,-92,-93,-93,-94],f2:[28,26,23,22,23,25,30,35,41,47,53,56,58,58,56,53,50,46,43,40,37,35,33,30],pt:[-30,-37,-33,-24,-19,-17,-14,-6,2,6,9,18,30,37,33,24,19,17,14,6,-2,-6,-9,-18],st:[31,27,28,31,29,19,6,-5,-15,-25,-34,-36,-31,-27,-28,-31,-29,-19,-6,5,15,25,34,36],sl:[-17,-18,-18,-17,-15,-11,-5,1,7,11,14,16,17,18,18,17,15,11,5,-1,-7,-11,-14,-16],l:[43,42,36,29,24,21,20,20,23,27,34,40,43,42,36,29,24,21,20,20,23,27,34,40]},
    run:{T:0.75,y:[934,924,908,891,878,873,877,890,907,923,934,938,934,924,908,891,878,873,877,890,907,923,934,938],x:[-12,-7,0,6,11,13,14,14,15,16,16,16,12,7,0,-6,-11,-13,-14,-14,-15,-16,-16,-16],ax:[45,35,23,9,-3,-10,-9,0,17,38,58,77,93,106,116,123,126,123,115,103,89,75,63,53],ay:[105,98,97,95,96,103,114,134,162,184,212,255,269,291,308,312,301,273,258,230,186,134,117,116],az:[237,173,108,41,-24,-89,-153,-210,-258,-296,-330,-353,-358,-352,-333,-291,-229,-160,-90,-18,56,131,198,240],p:[-9,-5,-3,-1,1,4,9,19,34,52,67,75,81,86,87,84,78,68,54,38,23,8,-2,-9],c:[0,0,0,0,1,4,9,19,34,53,56,31,0,0,0,0,0,0,0,0,0,0,0,0],u0:[-8,-10,-9,-6,-2,0,2,3,5,8,10,12,12,12,11,9,9,9,9,8,6,3,-1,-5],u1:[-75,-76,-80,-85,-90,-94,-96,-98,-98,-98,-98,-98,-98,-97,-97,-95,-93,-91,-87,-84,-81,-78,-76,-75],u2:[-65,-63,-58,-51,-42,-33,-26,-21,-18,-16,-15,-15,-17,-19,-22,-27,-33,-40,-47,-53,-58,-62,-64,-65],f0:[-1,0,-3,-9,-17,-23,-29,-34,-38,-43,-46,-48,-50,-49,-47,-44,-39,-35,-31,-26,-21,-15,-9,-4],f1:[-40,-38,-35,-28,-19,-9,3,13,21,24,24,21,17,11,2,-9,-19,-27,-31,-34,-36,-38,-39,-40],f2:[91,91,93,95,97,97,95,93,90,87,85,84,85,86,88,89,89,89,90,90,90,91,91,91],pt:[42,53,65,63,51,38,30,19,-1,-24,-36,-38,-42,-53,-65,-63,-51,-38,-30,-19,1,24,36,38],st:[112,116,110,94,74,48,18,-15,-46,-69,-86,-101,-112,-116,-110,-94,-74,-48,-18,15,46,69,86,101],sl:[-5,-5,-8,-14,-18,-18,-15,-12,-8,-3,2,5,5,5,8,14,18,18,15,12,8,3,-2,-5],l:[61,63,64,67,73,81,86,84,76,66,60,59,61,63,64,67,73,81,86,84,76,66,60,59]},
    jacks:{T:1.06,u0:[0,2,13,29,48,67,83,94,98,97,92,86,84,86,91,95,97,93,85,74,59,41,23,8],u1:[-99,-99,-99,-95,-87,-73,-54,-31,-7,15,32,44,48,44,31,13,-10,-31,-50,-67,-80,-91,-97,-99],u2:[-10,-9,-7,-5,-3,0,4,7,11,16,20,22,24,25,25,24,21,17,12,6,-1,-6,-10,-11],f0:[29,31,44,63,79,88,88,80,64,39,6,-27,-48,-46,-23,11,45,69,82,86,83,72,56,39],f1:[-88,-88,-81,-67,-44,-17,13,42,69,88,96,93,87,86,90,89,75,49,20,-7,-30,-51,-69,-82],f2:[36,34,36,40,42,43,42,39,34,26,16,10,11,18,30,41,48,51,49,48,47,47,44,40]}
  };
  /** The list l at t (0 to 1, round and round), smooth. */
  function ring(l, t) { var n = l.length, x = ((t % 1 + 1) % 1) * n, i = Math.floor(x), f = x - i, a = l[(i + n - 1) % n], b = l[i % n], c = l[(i + 1) % n], d = l[(i + 2) % n]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
  function trio(F, k, t) { return [ring(F[k + 0], t) / 100, ring(F[k + 1], t) / 100, ring(F[k + 2], t) / 100]; }
  /** Walking or running on the belt. o: { slope, lean, grip, high: how high the belt is }. */
  function onFeet(F, o) {
    var foot = function (t) { var z = ring(F.az, t) / 1000; return { ankle: [ring(F.ax, t) / 1000, ring(F.ay, t) / 1000 + o.high + o.slope * z, z], tip: [ring(F.p, t) - Math.atan(o.slope) / PI * 180, 0, 0], curl: Math.max(0, ring(F.c, t)), out: 5, knee: [0.03, 0, 1] }; };
    var arm = function (t) { return { up: trio(F, 'u', t), fore: trio(F, 'f', t), elbow: [0.2, -0.3, -1], palm: [-1, 0, 0.1], grip: o.grip }; };
    return function (t) {
      var l = ring(F.l, t) / 10 + o.lean, a = ring(F.pt, t) / 10, b = ring(F.st, t) / 10;
      return pose({ hips: [ring(F.x, t) / 1000, ring(F.y, t) / 1000 + o.high - 0.006 - o.slope * 0.24, 0], turn: [l * 0.6, 0, a], back: [l * 0.4, -ring(F.sl, t) / 10, b - a], head: [-l * 0.75, 0, -b * 0.85] }, arm(t), arm(t + 0.5), foot(t), foot(t + 0.5));
    };
  }
  /** A treadmill. slope: how steep. round: meters of belt in one round of the movement. */
  function treadmill(sl, round, high) {
    var t = Math.atan(sl) / PI * 180, y = function (z) { return high + sl * z; }, k = Math.round(round / 0.24);
    return [box([0, y(0) - 0.052, 0], [0.52, 0.1, 1.62], 'dark', -t, { r: 0.02 }), { s: 'belt', len: 1.56, w: 0.46, k: k, gap: round / k, slope: sl, high: high }, box([0, y(0.92) + 0.0, 0.92], [0.7, 0.17, 0.3], 'frame', -t, { r: 0.05 }), box([0, 1.2 + high, 0.93], [0.62, 0.3, 0.05], 'dark', -24, { r: 0.024 }), box([0, 1.215 + high, 0.902], [0.36, 0.17, 0.02], 'screen', -24, { r: 0.009 })]
      .concat(both(function (z) { return [box([z * 0.305, y(0) - 0.02, 0], [0.09, 0.07, 1.62], 'plate', -t, { r: 0.02 }), beam([z * 0.32, y(0.92), 0.92], [z * 0.32, 1.1 + high, 0.96], 0.06), beam([z * 0.32, 1.0 + high, 0.95], [z * 0.32, 0.98 + high, 0.5], 0.05), beam([z * 0.3, y(0.86), 0.86], [z * 0.3, 0.02, 0.86], 0.07), rod([z * 0.32, 0.99 + high, 0.72], [z * 0.32, 0.978 + high, 0.44], 0.028, 'dark')]; }));
  }
  M.walk = { view: 'corner', yaw: 62, loop: FLOW.walk.T, fit: [[0, 1.36, 1.05], [0, 0, -0.85], [0.36, 0, 1.0]], gear: treadmill(0, 1.14, 0.11), at: onFeet(FLOW.walk, { slope: 0, lean: 0, grip: 0.3, high: 0.11 }) };
  M['incline-walk'] = { view: 'side', yaw: 68, loop: 1.24, fit: [[0, 1.4, 1.05], [0, 0, -0.85], [0.36, 0, 0.95]], gear: treadmill(0.16, 1.14, 0.2), at: onFeet(FLOW.walk, { slope: 0.16, lean: 6, grip: 0.35, high: 0.2 }) };
  M.run = { view: 'side', yaw: 66, loop: FLOW.run.T, fit: [[0, 1.36, 1.05], [0, 0, -0.85], [0.36, 0, 1.0]], gear: treadmill(0, 1.603, 0.11), at: onFeet(FLOW.run, { slope: 0, lean: 0, grip: 0.6, high: 0.11 }) };
  M.march = { view: 'corner', loop: 1.3, at: function (t) {
    // One leg goes up while the other stands; the hips rise over the standing leg. The arms are those of the runner.
    var up = function (k) { k = (k % 1 + 1) % 1; return k < 0.5 ? Math.pow(Math.sin(k * 2 * PI), 2) : 0; }, leg = function (k) { var u = up(k), heel = ((k % 1) + 1) % 1 < 0.25 ? Math.pow(Math.sin((k % 1 + 1) % 1 * 4 * PI), 2) : 0; return { ankle: [0.1, 0.094 + 0.37 * u, -0.055 * heel + 0.26 * u], tip: [26 * heel * (1 - u) + 14 * u, 0, 0], out: 4, knee: [0.05, 0.1, 1] }; }, F = FLOW.run, s = wave(t);
    var arm = function (k) { return { up: trio(F, 'u', k), fore: trio(F, 'f', k), elbow: [0.2, -0.3, -1], palm: [-1, 0, 0.1], grip: 0.6 }; };
    return pose({ hips: [-0.022 * s, 0.945 + 0.008 * Math.cos(t * 4 * PI), 0], turn: [-1, -2 * s, -3 * s], back: [3, 3 * s, 7 * s], head: [0, -1 * s, -4 * s] }, arm(t + 0.62), arm(t + 0.12), leg(t), leg(t + 0.5));
  } };
  M['jumping-jacks'] = { view: 'front', yaw: 12, loop: 1.12, at: function (t) {
    // Two small jumps in one round: feet apart, feet together. Soft knees on the floor, long legs in the air.
    var F = FLOW.jacks, o = (1 - Math.cos((t + 0.04 * Math.sin(t * 4 * PI) * -1) * 2 * PI)) / 2, c = Math.cos(t * 4 * PI), y = 0.998 - 0.062 * c - 0.012 * o, x = 0.085 + 0.27 * o, dx = x - 0.109, air = Math.max(0, -c), tip = 14 + 22 * Math.max(0, -c), floor = ankle(tip, 0), len = 0.866, free = y - Math.sqrt(len * len - dx * dx), a = (floor[0] + free + Math.sqrt(Math.pow(floor[0] - free, 2) + 0.0002)) / 2;
    return stand({ hips: [0, y, -0.03], turn: [5 + 2 * c, 0, 0], back: [2, 0, 0], head: [-6, 0, 0] }, { up: trio(F, 'u', t), fore: trio(F, 'f', t), elbow: [0.3, 0, -1], palm: [-0.4, -0.4, 0.8], grip: 0.12 }, { ankle: [x, a, floor[1] + 0.0], tip: [tip, 0, 0], curl: a > floor[0] + 0.004 ? tip * Math.max(0, 1 - (a - floor[0]) * 30) : tip, out: 8 + 8 * o, knee: [0.35 * o + 0.08, 0, 1] });
  } };
  (function () {
    var C = [0, 0.33, 0.3], R = 0.16, ped = function (t) { var a = t * 2 * PI; return [0.13, C[1] + R * Math.cos(a), C[2] + R * Math.sin(a)]; }; // turns forward: over the top to the front
    M.bike = { view: 'side', yaw: 72, fit: [[0, 0.3, 1.05], [0, 0, -0.36]], loop: 0.9, gear: [box([0, 0.935, -0.05], [0.2, 0.07, 0.17], 'blue', 0, { r: 0.034 }), box([0, 0.94, 0.08], [0.09, 0.055, 0.2], 'blue', 0, { r: 0.026 }), rod([0, 0.91, -0.02], [0, 0.62, 0.09], 0.02), beam([0, 0.66, 0.075], [0, 0.33, 0.2], 0.06), beam([0, 0.3, 0.18], [0, 0.42, 0.78], 0.06), beam([0, 0.4, 0.68], [0, 0.94, 0.6], 0.06), rod([0, 0.9, 0.605], [0, 1.14, 0.57], 0.02), beam([0, 0.33, 0.2], [0, 0.05, -0.3], 0.055), beam([0, 0.42, 0.78], [0, 0.05, 0.98], 0.055), beam([-0.24, 0.03, -0.32], [0.24, 0.03, -0.32], 0.06), beam([-0.24, 0.03, 0.98], [0.24, 0.03, 0.98], 0.06), rod([-0.2, 1.16, 0.56], [0.2, 1.16, 0.56], 0.016), rod([0.2, 1.16, 0.56], [0.2, 1.19, 0.72], 0.018, 'dark'), rod([-0.2, 1.16, 0.56], [-0.2, 1.19, 0.72], 0.018, 'dark'), box([0, 1.21, 0.6], [0.17, 0.12, 0.03], 'dark', -30, { r: 0.014 }), disc([0, 0.33, 0.78], 0.24, 0.05, { spin: 3, spokes: 1 }), rod([-0.09, 0.33, 0.3], [0.09, 0.33, 0.3], 0.03), disc([0.055, 0.33, 0.3], 0.085, 0.012, { spin: 1 })].concat(both(function (z, s) { return [beam([z * 0.08, C[1], C[2]], { of: { pt: s }, o: [z * -0.05, 0, 0] }, 0.026, 'steel'), box({ pt: s }, [0.1, 0.022, 0.09], 'dark')]; })),
      at: function (t) { var l = ped(t), r = ped(t + 0.5), f = function (p, k) { var u = 9 + 11 * Math.sin(k * 2 * PI + PI + 0.4), an = u; return { at: [0.13, p[1] + 0.011, p[2] - 0.139], up: an, out: 0, knee: [0.02, 0.3, 1] }; };
        return Object.assign(pose({ hips: [0.006 * wave(t), 1.052 + 0.003 * Math.cos(t * 4 * PI), 0], turn: [25, -1.6 * wave(t), 0], back: [9 + 0.8 * Math.cos(t * 4 * PI), 2 * wave(t), 0], head: [-24, 0, 0] }, { at: [0.2, 1.19, 0.65], elbow: [0.5, -1, -0.3], palm: [-1, -0.15, 0], grip: 0.85 }, { at: [0.2, 1.19, 0.65], elbow: [0.5, -1, -0.3], palm: [-1, -0.15, 0], grip: 0.85 }, f(l, t), f(r, t + 0.5)), { pts: { L: l, R: flip(r) } }); } };
    var ell = function (t) { var a = t * 2 * PI; return [0.12, 0.3 + 0.1 * Math.cos(a), 0.02 + 0.22 * Math.sin(a)]; };
    M.elliptical = { view: 'side', yaw: 68, fit: [[0, 0.3, 0.8], [0, 0, -0.92]], loop: 1.5, gear: feet(-0.8, 0.78, [[-0.8, 0.26], [0.78, 0.26]]).concat([beam([0, 0.05, 0.66], [0, 1.3, 0.6], 0.07), box([0, 1.38, 0.6], [0.32, 0.2, 0.05], 'dark', -20, { r: 0.024 }), box([0, 1.385, 0.572], [0.2, 0.11, 0.02], 'screen', -20, { r: 0.009 }), disc([0, 0.34, -0.62], 0.27, 0.06, { spin: 1, spokes: 1 }), beam([0, 0.05, -0.62], [0, 0.34, -0.62], 0.06), rod([-0.12, 0.34, -0.62], [0.12, 0.34, -0.62], 0.03), rod([-0.2, 0.62, 0.52], [0.2, 0.62, 0.52], 0.03)]).concat(both(function (z, s) { return [box({ of: { pt: s }, o: [0, -0.024, 0.07] }, [0.15, 0.04, 0.36], 'plate', 0, { r: 0.018 }), beam({ of: { pt: s }, o: [z * 0.05, -0.05, 0.2] }, { pt: s + 'k' }, 0.04), beam({ pt: s + 'k' }, { pt: s + 'j' }, 0.045), beam({ pt: s + 'j' }, off('hand' + s, 0, -0.09, 0.02), 0.045), rod(off('hand' + s, 0, -0.1, 0.02), off('hand' + s, 0, 0.09, -0.01), 0.02, 'dark'), beam({ of: { pt: s }, o: [0, -0.05, 0.2] }, { pt: s + 'c' }, 0.045), beam({ pt: s + 'c' }, [z * 0.1, 0.34, -0.62], 0.04, 'steel')]; })),
      at: function (t) { var l = ell(t), r = ell(t + 0.5), h = function (p) { var k = (p[2] - 0.02) / 0.22; return { at: [0.24, 1.2 + 0.02 * k, 0.4 - 0.13 * k], elbow: [0.5, -1, -0.5], palm: [-1, 0, 0], grip: 0.9 }; }, f = function (p) { return { at: p, up: 0, tip: [6 * (p[2] - 0.02) / -0.22 + 3, 0, 0], out: 0, knee: [0.03, 0, 1] }; };
        var j = [0.2, 0.62, 0.52], low = function (p) { var k = (p[2] - 0.02) / 0.22; return [0.18, 0.2, 0.52 + 0.15 * k]; }, crank = function (k) { var a = k * 2 * PI; return [0.12, 0.34 + 0.12 * Math.cos(a), -0.62 + 0.2 * Math.sin(a) * 0.62]; };
        return Object.assign(pose({ hips: [-0.012 * wave(t + 0.1), 1.145 + 0.01 * Math.cos(t * 4 * PI), 0], turn: [4, 0, 3 * wave(t)], head: [-3, 0, wave(t) * 5], back: [2, 0, wave(t) * -10] }, h(l), h(r), f(l), f(r)), { pts: { L: l, R: flip(r), Lj: j, Rj: flip(j), Lk: low(l), Rk: flip(low(r)), Lc: crank(t), Rc: flip(crank(t + 0.5)) } }); } };
    var foot = { ankle: [0.12, 0.27, 0.62], tip: [-42, 0, 0], out: 3, knee: [0.05, 1, 0.2] }, ro = function (z, t, h) { return sym({ hips: [0, 0.4, z], turn: [t, 0, 0], back: [t > 0 ? 6 : 0, 0, 0], head: [-t * 0.5, 0, 0] }, h, foot); }, bar = function (y, z, e) { return { at: [0.16, y, z], elbow: e, palm: [0, -1, 0], grip: 0.9 }; };
    M.rowing = { view: 'side', yaw: 72, fit: [[0, 0.5, 1.3], [0, 0, -0.9]], loop: 2.6, words: ['Legs, then arms', 'Slowly back'], gear: [box([0, 0.2, -0.05], [0.1, 0.07, 1.75], 'steel', 0, { r: 0.02 }), box({ of: 'hips', o: [0, -0.115, 0] }, [0.32, 0.06, 0.28], 'blue', 0, { r: 0.028 }), box({ of: 'hips', o: [0, -0.16, 0] }, [0.16, 0.05, 0.2], 'dark'), box([0.12, 0.23, 0.74], [0.13, 0.035, 0.36], 'plate', -42, { r: 0.016 }), box([-0.12, 0.23, 0.74], [0.13, 0.035, 0.36], 'plate', -42, { r: 0.016 }), rod([-0.08, 0.43, 1.02], [0.08, 0.43, 1.02], 0.27, 'frame'), rod([-0.086, 0.43, 1.02], [0.086, 0.43, 1.02], 0.22, 'dark'), disc([0.095, 0.43, 1.02], 0.17, 0.016, { spin: 4, spokes: 1 }), rod(off('handL', 0.08, 0, 0), off('handR', -0.08, 0, 0), 0.017, 'dark'), rod('hands', [0, 0.6, 0.82], 0.005, 'dark'), beam([0, 0.17, -0.84], [0, 0.03, -0.84], 0.06), beam([-0.2, 0.03, -0.84], [0.2, 0.03, -0.84], 0.06), beam([0, 0.2, 0.82], [0, 0.03, 0.96], 0.06), beam([-0.24, 0.03, 0.96], [0.24, 0.03, 0.96], 0.06), beam([0, 0.66, 1.02], [0, 0.95, 0.86], 0.035), box([0, 0.98, 0.84], [0.2, 0.14, 0.03], 'dark', -20, { r: 0.014 }), box([0, 0.982, 0.822], [0.14, 0.08, 0.014], 'screen', -20, { r: 0.006 })],
      keys: [[0, ro(0.13, 22, bar(0.72, 0.68, [0.4, -1, 0]))], [0.22, ro(-0.12, 18, bar(0.72, 0.42, [0.4, -1, 0]))], [0.33, ro(-0.2, -4, bar(0.74, 0.18, [0.4, -0.9, -0.4]))], [0.44, ro(-0.205, -14, bar(0.7, -0.09, [0.5, -0.5, -1]))], [0.5, ro(-0.205, -14, bar(0.7, -0.09, [0.5, -0.5, -1]))], [0.62, ro(-0.2, -2, bar(0.72, 0.2, [0.4, -0.9, -0.4]))], [0.74, ro(-0.17, 16, bar(0.72, 0.36, [0.4, -1, 0]))], [1, ro(0.13, 22, bar(0.72, 0.68, [0.4, -1, 0]))]] };
    // The steps come down; each foot rides one down, then goes up two. In half a round the machine moves one step.
    var SH = 0.2, SD = 0.27, LOW = 0.12, ON = 0.56, st = function (t) {
      t = (t % 1 + 1) % 1; var top = 2 * ON, k, n, foot = function (n) { return [LOW + SH * n, 0.02 + SD * (n - top / 2)]; }, p;
      if (t < ON) { p = foot(top - 2 * t); return { at: [0.11, p[0], p[1] - 0.05], up: 24 * Math.max(0, (t / ON - 0.72) / 0.28), out: 4, knee: [0.03, 0.1, 1] }; }
      k = (t - ON) / (1 - ON); n = soft(k) * top; p = foot(n); return { at: [0.11, LOW + SH * soft(k * 1.4) * top + 0.07 * Math.sin(PI * k), p[1] - 0.05 - 0.05 * Math.sin(PI * k)], up: 24 * Math.max(0, 1 - k * 2.2), out: 4, knee: [0.03, 0.1, 1] };
    };
    M.stairs = { view: 'side', yaw: 66, fit: [[0, 1, 0.85], [0, 0, -0.45]], loop: 2.2, steps: function (t) { var l = [], i, n; for (i = -1; i < 4; i++) { n = i + 2 * ON - Math.floor(2 * ON) - (2 * t) % 1; l.push([LOW + SH * n, 0.02 + SD * (n - ON)]); } return l; },
      gear: [{ s: 'steps', size: [0.6, SH, SD + 0.02] }, box([0, 0.45, 0.62], [0.7, 0.9, 0.34], 'frame', 0, { r: 0.05 }), box([0, 1.38, 0.62], [0.34, 0.22, 0.05], 'dark', -20, { r: 0.024 }), box([0, 1.385, 0.592], [0.22, 0.12, 0.02], 'screen', -20, { r: 0.009 }), beam([0, 0.85, 0.66], [0, 1.34, 0.64], 0.07)].concat(both(function (z) { return [box([z * 0.34, 0.13, 0.1], [0.06, 0.26, 1.1], 'dark', 0, { r: 0.028 }), rod([z * 0.33, 0.2, 0.62], [z * 0.33, 1.42, 0.62], 0.024, 'steel'), rod([z * 0.33, 1.18, 0.0], [z * 0.33, 1.4, 0.62], 0.022, 'dark'), rod([z * 0.33, 1.18, 0.0], [z * 0.33, 0.2, -0.3], 0.024, 'steel')]; })),
      at: function (t) { var r = { at: [0.33, 1.29, 0.31], elbow: [0.6, -0.7, -0.6], palm: [0, -1, 0], grip: 0.5 }; return pose({ hips: [0, 1.04 + 0.012 * Math.cos(t * 4 * PI), 0.03], turn: [7, 0, 0], head: [-4, 0, 0] }, r, r, st(t), st(t + 0.5)); } };
  })();
  // What a stretch stretches (blue on the person); the other exercises show their working muscles from plus.js in orange.
  var FEEL = { 'neck-stretch': ['neck'], 'shoulder-stretch': ['shoulders'], 'chest-stretch': ['chest', 'shoulders'], 'triceps-stretch': ['triceps', 'lats'], 'hip-stretch': ['hipflexors', 'quads'], 'hamstring-stretch': ['hamstrings', 'calves'], 'knee-hug': ['glutes', 'lowerback'],
    'back-twist': ['lowerback', 'glutes', 'abs'], 'cat-cow': ['upperback', 'lowerback'], 'child-pose': ['lats', 'lowerback'], 'calf-stretch': ['calves'], 'quad-stretch': ['quads', 'hipflexors'] };
  Object.keys(FEEL).forEach(function (n) { M[n].feel = FEEL[n]; });
  var NEUTRAL = stand({}, hang);

  // ---- From one position to another ----
  var DIRS = { dir: 1, up: 1, fore: 1, elbow: 1, palm: 1, fingers: 1, thigh: 1, shin: 1, knee: 1 };
  /** Softly from direction a to b, as an arc. */
  function arc(a, b, t) { var x = E.norm(a), y = E.norm(b), d = Math.max(-1, Math.min(1, E.dot(x, y))), w = Math.acos(d), s = Math.sin(w); return s < 0.02 ? E.norm(E.mix(x, y, t)) : E.mix([0, 0, 0], E.add(x.map(function (v) { return v * Math.sin((1 - t) * w) / s; }), y, Math.sin(t * w) / s), 1); }
  function mixIn(a, b, t, k) {
    if (k === 'follow') { a = a === true ? 0 : a; b = b === true ? 0 : b; }
    if (a === b || b == null) return a; if (a == null) return b;
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
    if (Array.isArray(a) && Array.isArray(b)) return k === 'q' ? E.slerp(a, b, t) : (DIRS[k] && a.length === 3) ? arc(a, b, t) : E.mix(a, b, t);
    if (typeof a === 'object' && typeof b === 'object') {
      var o = {}, n; for (n in a) o[n] = mixIn(a[n], b[n], t, n); for (n in b) if (!(n in a)) o[n] = b[n];
      // A hand on a lever goes around the joint of the lever, not straight.
      if (a.piv && b.piv) { var p = a.piv, w1 = Math.atan2(a.at[1] - p[0], a.at[2] - p[1]), w2 = Math.atan2(b.at[1] - p[0], b.at[2] - p[1]), r1 = Math.sqrt(Math.pow(a.at[1] - p[0], 2) + Math.pow(a.at[2] - p[1], 2)), w = w1 + (w2 - w1) * t; o.at = [o.at[0], p[0] + r1 * Math.sin(w), p[1] + r1 * Math.cos(w)]; }
      return o;
    }
    return t < 0.5 ? a : b;
  }
  /** Two positions that place the arms or legs in the same way can be mixed. Others (a hand that lets go) are blended by coach3d.js, bone by bone. */
  function same(a, b) { var kind = function (h) { return h.on ? 'on' : h.at ? 'at' : h.up ? 'up' : h.dir ? 'dir' : h.thigh ? 'thigh' : 'ankle'; }; return ['L', 'R'].every(function (s) { return kind(a[s].hand) === kind(b[s].hand) && kind(a[s].foot) === kind(b[s].foot); }); }
  function soft(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  /** How a person moves a weight: no jerk at the start and the end. The effort is quick at first, the way back is long and even. */
  function glide(t) { t = Math.max(0, Math.min(1, t)); return t * t * t * (10 + t * (6 * t - 15)); }
  function effort(t) { return glide(Math.pow(Math.max(0, Math.min(1, t)), 0.86)); }
  function control(t) { t = Math.max(0, Math.min(1, t)); return soft(t) * 0.75 + glide(t) * 0.25; }
  /** Four positions, weighted: for a smooth way through many positions. */
  function blend4(p, w, k) {
    var a = p[1]; if (a == null || typeof a === 'string' || typeof a === 'boolean') return a; if (p.some(function (x) { return x == null || typeof x !== typeof a; })) return mixIn(p[1], p[2] == null ? p[1] : p[2], w[4], k);
    if (typeof a === 'number') return p[0] * w[0] + p[1] * w[1] + p[2] * w[2] + p[3] * w[3];
    if (Array.isArray(a)) { var v = a.map(function (x, i) { return p[0][i] * w[0] + p[1][i] * w[1] + p[2][i] * w[2] + p[3][i] * w[3]; }); return DIRS[k] ? (E.len(v) > 0.05 ? E.norm(v) : arc(p[1], p[2], w[4])) : v; }
    var o = {}, n; for (n in a) o[n] = blend4(p.map(function (x) { return x[n]; }), w, n); for (n in p[2]) if (!(n in a)) o[n] = p[2][n]; return o;
  }
  /** The keys of an exercise at u, without a stop or a corner at each key. */
  function along(k, u, loop) {
    var i = 0, n = k.length; while (i < n - 2 && u > k[i + 1][0]) i++;
    var a = i > 0 ? k[i - 1] : loop ? [k[n - 2][0] - 1, k[n - 2][1]] : null, b = k[i], c = k[i + 1], d = i < n - 2 ? k[i + 2] : loop ? [1 + k[1][0], k[1][1]] : null, L = c[0] - b[0], t = (u - b[0]) / L, t2 = t * t, t3 = t2 * t;
    if (!same(b[1], c[1]) || (a && !same(a[1], b[1])) || (d && !same(c[1], d[1]))) return { a: b[1], b: c[1], t: soft(t) };
    var h1 = t3 - 2 * t2 + t, h2 = t3 - t2, m1 = a ? L / (c[0] - a[0]) : 1, m2 = d ? L / (d[0] - b[0]) : 1, w = [0, 2 * t3 - 3 * t2 + 1, 3 * t2 - 2 * t3, 0, t];
    if (a) { w[0] -= h1 * m1; w[2] += h1 * m1; } else { w[1] -= h1; w[2] += h1; }
    if (d) { w[1] -= h2 * m2; w[3] += h2 * m2; } else { w[1] -= h2; w[2] += h2; }
    return { a: blend4([a ? a[1] : b[1], b[1], c[1], d ? d[1] : c[1]], w), t: 0 };
  }
  /** A living body is never quite still: it breathes, and it shifts its weight a little. ms: the time. Hands and feet stay where they are. */
  function alive(p, ms, much) {
    var o = {}, k, s = ms / 1000, air = Math.sin(s * 2 * PI / 3.9) * much, way = (Math.sin(s * 2 * PI / 7.3) + 0.5 * Math.sin(s * 2 * PI / 4.7 + 1)) * much, up = !p.turn || Math.abs(p.turn[0]) + Math.abs(p.turn[1] || 0) < 45, z = function (l) { return l || [0, 0, 0]; }; for (k in p) o[k] = p[k];
    o.back = E.add(z(p.back), [-0.9 * air, up ? 0.5 * way : 0, 0]); o.head = E.add(z(p.head), [0.6 * air + 0.4 * way, 0.3 * way, 0.7 * way]);
    if (up && p.hips[1] > 0.8) o.hips = E.add(p.hips, [0.0035 * way, -0.0012 * Math.abs(way), 0]);
    ['L', 'R'].forEach(function (n) { o[n] = { foot: p[n].foot, hand: Object.assign({}, p[n].hand, { shrug: (p[n].hand.shrug || 0) + 0.9 * air }) }; });
    return o;
  }
  /** The body at u (0: start, 1: finish) as bones. right: the other side. ms: the time, for a body that breathes. */
  function body(B, id, u, right, ms) {
    var m = M[id], a, b, k = m.keys, t = u;
    if (m.at) a = m.at(u);
    else if (k) { k = along(k, u, m.loop); a = k.a; b = k.b; t = k.t; }
    else { a = m.a; b = m.b; }
    if (right) { a = mirror(a); if (b) b = mirror(b); }
    if (!b || same(a, b)) { var o = b ? mixIn(a, b, t) : a; if (ms && !m.at) o = alive(o, ms, 1); var r = E.place(B, o); r.pts = o.pts || null; r.hips = o.hips; return r; }
    if (ms) { a = alive(a, ms, 1); b = alive(b, ms, 1); }
    var x = E.place(B, a), y = E.place(B, b), z = E.between(B, x, y, t); z.miss = {}; z.hips = E.mix(a.hips, b.hips, t); return z;
  }

  // ---- The timer moves the person ----
  var EFFORT = { 6: [2, 1, 3], 8: [3, 1, 4] }, SHOW = [1.7, 0.7, 2.6];
  /**
   * What the person does at this moment: { u, right, word, rep, of, over, left: milliseconds until the last rep at this speed }. It is always the same for the same moment.
   * s: { mode: 'show' | 'ready' | 'set' | 'rest', ms: milliseconds, len, reps, slow, right, left: ms until the rest ends,
   *      both: left and right in one timer, from: { ms, n } the speed changed there, after n reps }.
   */
  function at(id, s) {
    var m = M[id], w = m.words || [], T = EFFORT[s.slow ? 8 : 6], ms = Math.max(0, s.ms), r, x, u, n;
    if (m.loop) {
      if (s.mode === 'rest' || s.mode === 'ready') return { u: 0, stand: s.mode === 'rest', word: '' };
      return { u: turns(m, ms, s.mode === 'set' ? s.len : 0, s.mode === 'show') % 1, word: s.mode === 'set' ? 'Easy pace' : '', loops: turns(m, ms, s.len, s.mode === 'show') };
    }
    if (s.mode === 'ready') return { u: 0, right: !!s.right, word: 'Get ready' };
    if (s.mode === 'rest') return { u: 0, right: !!s.right, stand: s.left > 5000, word: '' };
    if (m.wave) { x = 4000; return { u: (1 - Math.cos(ms / x * PI)) / 2, word: Math.floor(ms / x) % 2 ? w[1] : w[0] }; }
    if (s.both && s.mode === 'set') { x = s.len / 2; r = Math.min(1, Math.floor(ms / x)); s = Object.assign({}, s, { ms: ms - r * x, len: x, right: r > 0, both: false }); ms = s.ms; }
    if (m.hold && s.mode === 'set') {
      n = s.len / 1000; var into = Math.min(3, n / 4); x = ms / 1000;
      return { u: glide(x / into), right: !!s.right, word: x < into ? w[0] : w[1], breathe: x > into };
    }
    if (m.hold) T = [3, 3, 3];
    if (s.mode === 'show') T = m.hold ? T : SHOW;
    var parts = m.down ? [T[2], T[1], T[0]] : T, all = T[0] + T[1] + T[2], two = m.sides || m.alt, reps = (s.reps || 0) * (two ? 2 : 1), from = s.mode === 'set' && s.from || { ms: 0, n: 0 };
    x = Math.max(0, ms - from.ms) / 1000; n = Math.floor(x / all); r = x - n * all; n += from.n;
    if (s.mode === 'set' && reps && n >= reps) return { u: 0, right: !!m.sides, word: 'Tap Done when you finish', rep: s.reps, of: s.reps, n: reps, over: true, left: 0 };
    u = r < parts[0] ? (m.down ? control : effort)(r / parts[0]) : r < parts[0] + parts[1] ? 1 : 1 - (m.down ? effort : control)((r - parts[0] - parts[1]) / parts[2]);
    var second = m.sides && (s.mode === 'show' ? n % 4 > 1 : !!s.reps && n >= s.reps);
    return { u: u, right: !!(m.alt ? n % 2 : second), word: r < parts[0] ? w[0] : r < parts[0] + parts[1] ? w[1] : w[2], rep: s.mode === 'set' ? (m.sides && s.reps ? n % s.reps : m.alt ? Math.floor(n / 2) : n) + 1 : 0, of: s.reps || 0, n: n, left: s.mode === 'set' && reps ? Math.max(0, ((reps - from.n) * all - x) * 1000) : 0, side: two && s.mode === 'set' ? ((m.alt ? n % 2 : second) ? 'right' : 'left') : '' };
  }
  /** Rounds of a cardio movement until now: slower in the first and the last minute. */
  function turns(m, ms, len, show) {
    var s = ms / 1000, r = 0.72, first = Math.min(60, len / 3000), n; if (show || !len) return s / m.loop * r;
    n = Math.min(s, first) * r + Math.max(0, Math.min(s, len / 1000 - first) - first) + Math.max(0, s - Math.max(first, len / 1000 - first)) * r;
    return n / m.loop;
  }
  return { ALL: M, at: at, body: body, mirror: mirror, neutral: NEUTRAL, turns: turns, alive: alive };
})(globalThis.EasyBody);
