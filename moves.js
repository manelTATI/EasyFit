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
  /** The ankle when the heel is u degrees up and the ball of the foot stays at z: [y, z]. */
  function ankle(u, z) { return [0.02 + 0.082 * Math.cos(deg(u)) + 0.139 * Math.sin(deg(u)), z - 0.139 * Math.cos(deg(u)) + 0.082 * Math.sin(deg(u))]; }
  /** A straight body from the ankles (or knees), t degrees away from standing. */
  function line(from, t, l) { return { hips: [0, from[0] + l * Math.cos(deg(t)), from[1] + l * Math.sin(deg(t))], turn: [t, 0, 0] }; }

  // ---- What stands around the person ----
  // box: { at, size, tip, c }. rod: { a, b, r, c }. bell and grip: held in a hand. wall, mat. A point can be [x, y, z], 'handL', 'hands', { b: bone, o: offset } or { pt: name }.
  function box(at, size, c, tip, more) { return Object.assign({ s: 'box', at: at, size: size, c: c || 'gray', tip: tip || 0 }, more); }
  function rod(a, b, r, c, more) { return Object.assign({ s: 'rod', a: a, b: b, r: r || 0.014, c: c || 'steel' }, more); }
  function both(f) { return f(1, 'L').concat(f(-1, 'R')); }
  function off(p, x, y, z) { return { of: p, o: [x, y, z] }; }
  /** A seat with a back pad. y: height of the seat, z: where the hips are, lean: degrees back. */
  function seat(y, lean, back) {
    var l = [box([0, y - 0.04, 0.09], [0.4, 0.08, 0.46], 'blue'), rod([0, y - 0.08, 0.08], [0, 0.03, 0.08], 0.03), box([0, 0.025, 0.02], [0.5, 0.05, 0.6], 'dark')];
    if (back !== false) { var t = deg(lean || 0), h = back || 0.62, d = 0.155; l.push(box([0, y + 0.06 + h / 2 * Math.cos(t), -d - h / 2 * Math.sin(t) + 0.0], [0.34, h, 0.07], 'blue', -(lean || 0)), rod([0, 0.05, -d - 0.12], [0, y + h * 0.75, -d - 0.05 - h * 0.7 * Math.sin(t)], 0.025)); }
    return l;
  }
  function wall(z) { return [box([0, 1.1, z + 0.03], [1.5, 2.2, 0.06], 'wall', 0, { fit: 0 })]; }
  function sideWall(x) { return [box([x + (x > 0 ? 0.03 : -0.03), 1.1, 0], [0.06, 2.2, 1.3], 'wall', 0, { fit: 0 })]; }
  function mat(z, l, w) { return [box([0, 0.006, z], [w || 0.75, 0.012, l || 1.9], 'mat', 0, { fit: 0 })]; }
  var BELLS = both(function (z, s) { return [{ s: 'bell', hand: s }]; }), GRIPS = both(function (z, s) { return [{ s: 'grip', hand: s }]; });
  /** The arms of a machine: from each hand to a joint of the machine. */
  function levers(p, out) { return GRIPS.concat(both(function (z, s) { return [rod(off('hand' + s, z * 0.055, 0, 0), off('hand' + s, z * (out || 0.1), 0, 0), 0.013), rod(off('hand' + s, z * (out || 0.1), 0, 0), [z * p[0], p[1], p[2]], 0.02)]; })); }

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
  M['chest-press'] = { view: 'corner', words: PUSH, gear: seat(0.44, 4).concat(levers([0.4, 1.5, -0.12])),
    a: sit({}, { at: [0.3, 0.92, 0.2], elbow: [1, -0.45, -0.5], palm: [0, -1, 0.1], grip: 0.9 }), b: sit({}, { at: [0.23, 0.95, 0.56], elbow: [1, -0.5, -0.2], palm: [0, -1, 0], grip: 0.9 }) };
  M['chest-fly'] = { view: 'front', words: ['Close', 'Hold', 'Slowly open'], gear: seat(0.44, 4).concat(both(function (z, s) { return [rod(off('hand' + s, 0, 0.08, 0), off('hand' + s, 0, -0.2, 0), 0.015), rod(off('hand' + s, 0, -0.2, 0), [z * 0.42, 0.62, -0.14], 0.02)]; })),
    a: sit({}, { dir: [1, -0.1, 0.22], far: 0.93, elbow: [0, -0.35, -1], palm: [0, 0, 1], bent: null, grip: 0.8 }), b: sit({}, { dir: [-0.3, -0.12, 1], far: 0.93, elbow: [1, -0.35, 0], palm: [-1, 0, 0.1], grip: 0.8 }) };
  (function () {
    var hand = { at: [0.27, 1.32, 0.815], flat: 0.08, fingers: [0, 1, 0], palm: [0, 0, 1], elbow: [0.8, -1, -0.3], grip: 0 }, f = flatFoot(0.12, 0, 4);
    M['wall-push-up'] = { view: 'side', down: 1, words: ['Slowly in', 'Hold', 'Push'], gear: wall(0.85), a: sym(line([0.094, 0.02], 13, 0.853), hand, f), b: sym(line([0.094, 0.02], 22.5, 0.853), hand, f) };
    var u = ankle(52, 0), h2 = press({ at: [0.25, 0.47, 1.3], fingers: [0, 0.1, 1] }), f2 = { at: [0.1, 0, -0.139], up: 52, out: 2 };
    M['incline-push-up'] = { view: 'side', down: 1, words: DOWN, gear: [box([0, 0.41, 1.5], [1.1, 0.08, 0.42], 'blue')].concat(both(function (z) { return [rod([z * 0.42, 0.38, 1.5], [z * 0.42, 0, 1.36], 0.022), rod([z * 0.42, 0.38, 1.5], [z * 0.42, 0, 1.64], 0.022)]; })),
      a: sym(line(u, 57, 0.853), h2, f2), b: sym(line(u, 67, 0.853), h2, f2) };
    var h3 = press({ at: [0.27, 0.038, 0.8] }), back = { ankle: [0.1, 0.085, -0.425], tip: [166, 0, 0], out: 0, knee: [0, -1, 0.3] };
    M['knee-push-up'] = { view: 'side', down: 1, words: DOWN, gear: mat(0.35, 1.9), a: sym(line([0.075, 0], 60, 0.425), h3, back), b: sym(line([0.075, 0], 77, 0.425), h3, back) };
  })();
  var LIE = 0.105, lieFoot = { at: [0.14, 0, 0.4], out: 4, knee: [0, 1, 0.25] };
  function lie(more, hand, foot) { return sym(Object.assign({ hips: [0, LIE, 0], turn: [-90, 0, 0], back: [0, 0, 0], head: [6, 0, 0] }, more), hand, foot || lieFoot); }
  var armsFlat = { dir: [0.35, -0.1, 1], far: 0.97, elbow: [0.8, -0.8, 0], palm: [0, -1, 0], grip: 0.1 };
  M['db-floor-press'] = { view: 'corner', words: PUSH, gear: mat(-0.2, 1.9).concat(BELLS), a: lie({}, { at: [0.42, 0.378, -0.33], elbow: [0.7, -1, 0.35], palm: [0, 0, 1], grip: 0.95 }), b: lie({}, { at: [0.2, 0.68, -0.43], elbow: [1, -0.2, 0.3], palm: [0, 0, 1], grip: 0.95 }) };

  // ---- Back ----
  M['lat-pulldown'] = { view: 'corner', words: PULL, gear: seat(0.44, 0, false).concat([rod(off('handL', 0.12, 0, 0), off('handR', -0.12, 0, 0), 0.014), rod('hands', [0, 1.98, 0.16], 0.006, 'dark'), rod([-0.24, 0.68, 0.24], [0.24, 0.68, 0.24], 0.05, 'blue'), rod([0, 0.05, 0.85], [0, 2.02, 0.85], 0.03), rod([0, 2, 0.85], [0, 2, 0.14], 0.03)]),
    a: sit({ turn: [-6, 0, 0] }, { at: [0.36, 1.5, 0.12], elbow: [1, -0.6, 0.2], palm: [0, 0, 1], grip: 0.95 }), b: sit({ turn: [-14, 0, 0], back: [-4, 0, 0] }, { at: [0.36, 1.02, 0.12], elbow: [0.35, -1, -0.3], palm: [0, 0, 1], grip: 0.95, bent: [0, 1.2, 0] }) };
  (function () {
    var f = { at: [0.12, 0.34, 0.9], tip: [-78, 0, 0], out: 4, knee: [0.05, 1, 0.1] }, s = function (hand) { return sym({ hips: [0, 0.45, 0], turn: [0, 0, 0], back: [0, 0, 0], head: [0, 0, 0] }, hand, f); };
    M['seated-row'] = { view: 'side', words: PULL, gear: [box([0, 0.32, 0], [0.34, 0.08, 0.7], 'blue'), rod([0, 0.28, -0.2], [0, 0.02, -0.2], 0.03), rod([0, 0.28, 0.25], [0, 0.02, 0.25], 0.03), box([0, 0.38, 0.93], [0.5, 0.34, 0.05], 'gray', -12), rod(off('handL', 0.03, 0, 0), off('handR', -0.03, 0, 0), 0.014), rod('hands', [0, 0.62, 1.15], 0.006, 'dark'), rod([0, 0.02, 1.17], [0, 0.95, 1.17], 0.035)],
      a: s({ at: [0.07, 0.78, 0.53], elbow: [0.5, -1, -0.4], palm: [-1, 0, 0], grip: 0.9, forth: 5 }), b: s({ at: [0.08, 0.69, 0.23], elbow: [0.3, -0.35, -1], palm: [-1, 0, 0], grip: 0.9, forth: -10 }) };
    var t = function (hand) { return sit({ turn: [6, 0, 0], hips: [0, SIT, -0.02] }, hand, { at: [0.2, 0, 0.3], out: 14, knee: [0.4, 0.4, 1] }); }, pad = [box([0, 0.9, 0.23], [0.24, 0.36, 0.07], 'blue', 6), rod([0, 0.88, 0.27], [0, 0.05, 0.42], 0.028)];
    M['supported-row'] = { view: 'side', words: PULL, gear: seat(0.44, 0, false).concat(pad, levers([0.3, 0.3, 0.7], 0.08)),
      a: t({ at: [0.21, 0.88, 0.58], elbow: [0.5, -1, -0.4], palm: [-1, 0, 0], grip: 0.9, forth: 5 }), b: t({ at: [0.25, 0.83, 0.2], elbow: [0.3, -0.25, -1], palm: [-1, 0, 0], grip: 0.9, forth: -10 }) };
    M['rear-fly'] = { view: 'corner', words: ['Open', 'Hold', 'Slowly back'], gear: seat(0.44, 0, false).concat(pad, both(function (z, s) { return [rod(off('hand' + s, 0, -0.06, 0), off('hand' + s, 0, 0.18, 0), 0.015), rod(off('hand' + s, 0, 0.18, 0), [z * 0.12, 1.5, 0.3], 0.018)]; })),
      a: t({ dir: [-0.12, -0.04, 1], far: 0.93, elbow: [1, -0.25, 0], palm: [-1, 0, 0], grip: 0.9 }), b: t({ dir: [1, -0.02, 0.06], far: 0.93, elbow: [0, -0.25, -1], palm: [0, 0, 1], grip: 0.9, forth: -12 }) };
  })();
  function band(b) { return both(function (z, s) { return [rod('hand' + s, [z * b[0], b[1], b[2]], 0.007, 'band')]; }).concat(GRIPS); }
  M['band-row'] = { view: 'side', words: PULL, gear: band([0.03, 1.2, 1.35]).concat([rod([0, 0.02, 1.37], [0, 1.6, 1.37], 0.03)]),
    a: stand({}, { at: [0.15, 1.24, 0.55], elbow: [0.5, -1, -0.4], palm: [-1, 0, 0], grip: 0.9 }), b: stand({}, { at: [0.23, 1.14, 0.17], elbow: [0.25, -0.35, -1], palm: [-1, 0, 0], grip: 0.9, forth: -10 }) };
  (function () {
    var body = { hips: [0, 0.885, 0], turn: [76, 0, 0], back: [4, 0, 0], head: [-14, 0, 0] }, rest = { at: [0.19, 0.42, 0.45], flat: 0.08, fingers: [0, 0, 1], palm: [0, -1, 0], elbow: [0.6, 0, -1], grip: 0.05 }, leg = { at: [0.2, 0, -0.02], out: 8, knee: [0.1, 0, 1] }, kneel = { ankle: [0.13, 0.5, -0.42], tip: [166, 0, 0], out: 0, knee: [0, -0.3, 1] };
    M['db-row'] = { view: 'side', sides: 1, words: ['Pull', 'Hold', 'Slowly down'], gear: [box([-0.16, 0.375, 0.08], [0.28, 0.09, 1.15], 'blue', 0, { flip: 1 }), rod([-0.16, 0.34, -0.38], [-0.16, 0.02, -0.38], 0.03, 'steel', { flip: 1 }), rod([-0.16, 0.34, 0.54], [-0.16, 0.02, 0.54], 0.03, 'steel', { flip: 1 }), { s: 'bell', hand: 'L', flip: 1 }],
      a: pose(Object.assign({}, body), { at: [0.21, 0.42, 0.44], elbow: [0.1, 0.3, -1], palm: [-1, 0, 0], grip: 0.95 }, rest, leg, kneel), b: pose(Object.assign({}, body), { at: [0.24, 0.77, 0.16], elbow: [0.2, 1, -0.5], palm: [-1, 0, 0], grip: 0.95, forth: -8 }, rest, leg, kneel) };
  })();

  // ---- Shoulders and arms ----
  M['shoulder-press'] = { view: 'front', words: ['Push', 'Hold', 'Slowly down'], gear: seat(0.44, 4).concat(levers([0.45, 0.95, -0.3])),
    a: sit({}, { at: [0.33, 1.08, 0.1], elbow: [0.45, -1, 0.1], palm: [0, 0, 1], grip: 0.9 }), b: sit({}, { at: [0.25, 1.565, 0.06], elbow: [1, -0.3, 0.2], palm: [0, 0, 1], grip: 0.9 }) };
  M['band-rotation'] = { view: 'front', sides: 1, words: ['Turn out', 'Hold', 'Slowly back'], gear: [rod('handL', [-0.85, 1.12, 0.22], 0.007, 'band', { flip: 1 }), { s: 'grip', hand: 'L', flip: 1 }, rod([-0.87, 0.02, 0.22], [-0.87, 1.5, 0.22], 0.03, 'steel', { flip: 1 })],
    a: pose({ hips: [0, 0.94, 0] }, { up: [0.12, -1, 0.05], fore: [-0.8, 0.02, 0.62], elbow: [0, -1, 0], palm: [-0.6, 0, -0.8], grip: 0.9 }, hang, flatFoot(0.13, 0)), b: pose({ hips: [0, 0.94, 0] }, { up: [0.12, -1, 0.05], fore: [0.72, 0.02, 0.68], elbow: [0, -1, 0], palm: [-0.7, 0, 0.72], grip: 0.9 }, hang, flatFoot(0.13, 0)) };
  M['band-pull-apart'] = { view: 'front', words: PULL, gear: [rod('handL', 'handR', 0.007, 'band')].concat(GRIPS),
    a: stand({}, { dir: [0.02, -0.08, 1], far: 0.95, elbow: [0.6, -1, 0], palm: [0, -1, 0], grip: 0.9 }), b: stand({}, { dir: [1, -0.06, 0.14], far: 0.95, elbow: [0, -0.6, -1], palm: [0, -1, 0], grip: 0.9, forth: -10 }) };
  M['db-side-raise'] = { view: 'front', words: LIFT, gear: BELLS, a: stand({}, { dir: [0.2, -1, 0.06], far: 0.96, elbow: [0.4, 0, -1], palm: [-1, 0, 0], grip: 0.95 }), b: stand({}, { dir: [1, -0.06, 0.12], far: 0.96, elbow: [0, -0.3, -1], palm: [0, -1, 0], grip: 0.95 }) };
  M['biceps-curl'] = { view: 'side', words: ['Curl up', 'Hold', 'Slowly down'], gear: seat(0.44, 0, false).concat([box([0, 0.8, 0.33], [0.52, 0.4, 0.06], 'blue', -38), rod([0, 0.78, 0.36], [0, 0.05, 0.42], 0.03)], levers([0.3, 0.72, 0.42], 0.06)),
    a: sit({ turn: [7, 0, 0], hips: [0, SIT, -0.06] }, { up: [0.02, -0.72, 0.7], fore: [0, -0.52, 0.86], elbow: [0, -1, -0.3], palm: 'flex', grip: 0.9 }, { at: [0.2, 0, 0.32], out: 12, knee: [0.4, 0.4, 1] }), b: sit({ turn: [7, 0, 0], hips: [0, SIT, -0.06] }, { up: [0.02, -0.72, 0.7], fore: [0, 0.96, -0.1], elbow: [0, -1, -0.3], palm: 'flex', grip: 0.9 }, { at: [0.2, 0, 0.32], out: 12, knee: [0.4, 0.4, 1] }) };
  M['triceps-pushdown'] = { view: 'side', words: ['Push down', 'Hold', 'Slowly up'], gear: [rod(off('handL', 0.06, 0, 0), off('handR', -0.06, 0, 0), 0.014), rod('hands', [0, 1.98, 0.42], 0.006, 'dark'), rod([0, 0.02, 0.75], [0, 2.02, 0.75], 0.035), rod([0, 2, 0.75], [0, 2, 0.4], 0.03)],
    a: stand({ turn: [6, 0, 0] }, { up: [0.03, -1, 0.06], fore: [-0.12, 0.12, 1], elbow: [0, 0, -1], palm: 'ext', grip: 0.9 }), b: stand({ turn: [6, 0, 0] }, { up: [0.03, -1, 0.06], fore: [-0.06, -1, 0.2], elbow: [0, 0, -1], palm: 'ext', grip: 0.9 }) };
  M['db-curl'] = { view: 'corner', words: ['Curl up', 'Hold', 'Slowly down'], gear: BELLS, a: stand({}, { up: [0.14, -1, 0.02], fore: [0.14, -1, 0.16], elbow: [0, 0, -1], palm: [0, 0, 1], grip: 0.95 }), b: stand({}, { up: [0.12, -1, 0.08], fore: [0.05, 0.86, 0.5], elbow: [0, 0, -1], palm: 'flex', grip: 0.95 }) };

  // ---- Legs ----
  (function () {
    var hold = { at: [0.27, 0.4, 0.04], elbow: [0.6, 0.2, -1], palm: [-1, 0, 0], grip: 0.9 }, t = deg(18), leg = function (d) { return { ankle: [0.14, 0.4 + d * Math.sin(t), d * Math.cos(t)], tip: [-92, 0, 0], out: 6, knee: [0.1, 1, 0] }; };
    var lp = function (d) { return sym({ hips: [0, 0.4, 0], turn: [-38, 0, 0], back: [8, 0, 0], head: [16, 0, 0] }, hold, leg(d)); };
    M['leg-press'] = { view: 'side', words: PUSH, gear: [box([0, 0.29, 0.04], [0.42, 0.08, 0.36], 'blue', -8), box([0, 0.62, -0.34], [0.4, 0.72, 0.08], 'blue', -38), rod([0, 0.26, 0.05], [0, 0.03, 0.05], 0.03), rod([0, 0.5, -0.32], [0, 0.03, -0.42], 0.03), box([0, 0.025, 0.25], [0.5, 0.05, 1.7], 'dark'), box({ of: 'feet', o: [0, 0.09, 0.115] }, [0.56, 0.42, 0.04], 'gray', 2), rod({ of: 'feet', o: [0, 0.02, 0.13] }, { of: 'feet', o: [0, -0.52, 0.3] }, 0.03)].concat(GRIPS, both(function (z) { return [rod([z * 0.27, 0.34, 0.04], [z * 0.27, 0.08, 0.04], 0.013)]; })),
      a: lp(0.6), b: lp(0.835) };
    var side = { at: [0.26, 0.55, 0.0], elbow: [0.5, 0.1, -1], palm: [-1, 0, 0], grip: 0.9 }, hold2 = both(function (z) { return [rod([z * 0.26, 0.53, 0.05], [z * 0.26, 0.53, -0.06], 0.014)]; }), high = function (th, sh, fw) { return sym({ hips: [0, 0.62, 0], turn: [-8, 0, 0], back: [3, 0, 0], head: [5, 0, 0] }, side, { thigh: th, shin: sh, knee: [0, 1, 0.2], follow: fw }); };
    var roll = function (z0) { return both(function (z, s) { return [rod({ b: 'lowerleg01.' + s, o: [-0.07, -0.36, z0] }, { b: 'lowerleg01.' + s, o: [0.12, -0.36, z0] }, 0.045, 'blue')]; }); };
    M['leg-extension'] = { view: 'side', words: ['Straighten', 'Hold', 'Slowly down'], gear: seat(0.53, 8).concat(roll(0.09), hold2, both(function (z, s) { return [rod([z * 0.22, 0.6, 0.42], { b: 'lowerleg01.' + s, o: [z * 0.06, -0.36, 0.09] }, 0.016)]; })), a: high([0.04, -0.02, 1], [0, -1, -0.02], true), b: high([0.04, -0.02, 1], [0.02, -0.16, 1], -10) };
    M['leg-curl'] = { view: 'side', words: ['Pull down', 'Hold', 'Slowly up'], gear: seat(0.53, 8).concat(roll(-0.085), hold2, [rod([-0.25, 0.75, 0.3], [0.25, 0.75, 0.3], 0.045, 'blue')], both(function (z, s) { return [rod([z * 0.24, 0.6, 0.42], { b: 'lowerleg01.' + s, o: [z * 0.07, -0.36, -0.085] }, 0.016)]; })), a: high([0.04, -0.02, 1], [0.02, -0.16, 1], -10), b: high([0.04, -0.02, 1], [0, -1, -0.32], -8) };
    var ab = function (x, o) { return sym({ hips: [0, SIT, 0], turn: [-6, 0, 0], back: [2, 0, 0], head: [4, 0, 0] }, Object.assign({}, side, { at: [0.26, 0.47, 0.03] }), { thigh: [x, 0.0, 1], shin: [x * 0.1, -1, -0.03], out: o, knee: [0, 1, 0.2] }); };
    M['hip-abduction'] = { view: 'front', words: ['Open', 'Hold', 'Slowly close'], gear: seat(0.44, 6).concat(both(function (z, s) { return [box({ b: 'lowerleg01.' + s, o: [z * 0.095, 0.02, -0.06] }, [0.05, 0.16, 0.2], 'blue'), rod([z * 0.2, 0.36, 0.1], { b: 'lowerleg01.' + s, o: [z * 0.13, -0.04, -0.06] }, 0.018)]; })), a: ab(-0.03, 2), b: ab(0.62, 30) };
    var up = 0.12, calf = function (u, y) { return sym({ hips: [0, 0.57, 0], turn: [4, 0, 0], back: [0, 0, 0], head: [0, 0, 0] }, { at: [0.12, y + 0.17, 0.33], elbow: [0.8, -0.5, -0.5], palm: [0, -1, 0], grip: 0.8 }, { at: [0.12, up, 0.35], up: u, out: 3, knee: [0, 1, 0.4] }); };
    M['seated-calf'] = { view: 'side', words: LIFT, gear: seat(0.48, 0, false).concat([box([0, up / 2, 0.52], [0.5, up, 0.13], 'gray')], both(function (z, s) { return [rod({ b: 'lowerleg01.' + s, o: [-0.07, 0.115, -0.05] }, { b: 'lowerleg01.' + s, o: [0.07, 0.115, -0.05] }, 0.045, 'blue')]; }), [rod({ of: 'hands', o: [-0.2, 0, 0] }, { of: 'hands', o: [0.2, 0, 0] }, 0.014), rod('hands', [0, 0.62, 0.72], 0.018), rod([0, 0.62, 0.72], [0, 0.02, 0.72], 0.03)]), a: calf(-14, 0.61), b: calf(26, 0.68) };
  })();
  M['glute-bridge'] = { view: 'side', words: LIFT, gear: mat(-0.15, 1.9), a: lie({}, armsFlat, { at: [0.13, 0, 0.36], out: 4, knee: [0, 1, 0.25] }), b: lie({ hips: [0, 0.31, -0.045], turn: [-117, 0, 0], head: [30, 0, 0], back: [6, 0, 0] }, armsFlat, { at: [0.13, 0, 0.36], out: 4, knee: [0, 1, 0.25] }) };
  (function () {
    var body = function (n) { return { hips: [0, 0.197, 0], turn: [0, 81, 0], back: [0, 0, 0], head: [4, n || 20, 0] }; };
    var low = { dir: [0.98, -0.13, 0.12], far: 0.985, elbow: [0, 0.2, -1], palm: [0, 1, 0], grip: 0.15 }, top = { at: [-0.28, 0.052, 0.34], flat: 0.08, fingers: [-0.5, -0.1, 0.85], palm: [0, -1, 0], elbow: [1, 0.8, -0.5], grip: 0.05 };
    var bent = { thigh: [-0.66, -0.05, 0.75], shin: [-0.72, 0.03, -0.69], follow: true };
    var shell = function (k) { return pose(body(), low, top, bent, { ankle: [0.6, 0.17, 0.02], knee: k, follow: true }); };
    M.clamshell = { view: 'front', sides: 1, words: ['Open', 'Hold', 'Slowly close'], gear: mat(0.1, 0.8, 2), a: mirror(shell([0, 0.06, 1])), b: mirror(shell([0.05, 1, 0.42])) };
    var lift = function (y) { return pose(body(), low, top, bent, { thigh: [1, y, 0.0], shin: [1, y, -0.03], knee: [0, 0, 1], follow: true }); };
    M['side-leg-lift'] = { view: 'front', sides: 1, words: LIFT, gear: mat(0.1, 0.8, 2), a: mirror(lift(-0.07)), b: mirror(lift(0.6)) };
    var away = { dir: [0.95, 0.03, 0.16], far: 0.8, elbow: [0, -1, -0.2], fingers: [0, 1, 0], palm: [1, 0, 0], grip: 0 }, hip = { up: [0.62, -0.78, -0.12], fore: [-0.8, -0.55, 0.22], elbow: [1, 0, -0.3], palm: [-1, -0.3, 0], grip: 0.3 };
    var side = function (x, t) { return pose({ hips: [-0.03, 0.945, 0], turn: [0, t, 0], back: [0, -t, 0], head: [0, 0, 0] }, hip, away, { thigh: [x, -1, 0.02], shin: [x, -1, -0.02], out: 4, follow: true, knee: [0, 0, 1] }, flatFoot(0.08, 0, 4)); };
    M['standing-leg-lift'] = { view: 'front', sides: 1, words: LIFT, gear: sideWall(-0.67).map(function (g) { g.flip = 1; g.size = [0.05, 2.2, 0.5]; return g; }), a: side(0.03, 0), b: side(0.58, 0) };
  })();
  (function () {
    var touch = { at: [0.2, 1.3, 0.47], flat: 0.08, fingers: [0, 1, 0.1], palm: [0, 0, 1], elbow: [0.5, -1, -0.2], grip: 0.12 }, cr = function (u, y, z) { return stand({ hips: [0, y, z] }, Object.assign({}, touch, { at: [0.2, 1.3 + (y - 0.94) * 0.5, 0.47] }), { at: [0.1, 0, 0], up: u, out: 4 }); };
    M['calf-raise'] = { view: 'side', words: LIFT, gear: wall(0.5), a: cr(0, 0.94, 0.03), b: cr(32, 1.0, 0.085) };
    var forward = { dir: [-0.05, -0.05, 1], far: 0.95, elbow: [0.6, -1, 0], palm: [0, -1, 0], grip: 0.1 }, chair = [box([0, 0.42, -0.42], [0.44, 0.05, 0.42], 'blue'), box([0, 0.76, -0.66], [0.42, 0.32, 0.04], 'blue', -4)].concat(both(function (z) { return [rod([z * 0.19, 0.4, -0.24], [z * 0.19, 0, -0.24], 0.016), rod([z * 0.19, 0.9, -0.66], [z * 0.19, 0, -0.63], 0.016)]; }));
    M['chair-squat'] = { view: 'side', down: 1, words: DOWN.slice(0, 2).concat('Stand up'), gear: chair, a: stand({}, forward, flatFoot(0.15, 0, 12)), b: stand({ hips: [0, 0.54, -0.37], turn: [36, 0, 0], back: [2, 0, 0], head: [-22, 0, 0] }, Object.assign({}, forward, { dir: [-0.05, 0.05, 1] }), flatFoot(0.15, 0, 12)) };
    var gob = { in: 'chest', at: [0.03, 1.26, 0.235], elbow: [0.35, -1, 0.25], fingers: [-0.35, 0.75, 0.3], palm: [-0.75, 0.3, -0.3], grip: 0.55 };
    M['db-goblet-squat'] = { view: 'corner', down: 1, words: DOWN.slice(0, 2).concat('Stand up'), gear: [{ s: 'bell', at: 'hands', up: 1 }], a: stand({}, gob, flatFoot(0.17, 0, 18)), b: stand({ hips: [0, 0.5, -0.24], turn: [28, 0, 0], back: [2, 0, 0], head: [-18, 0, 0] }, gob, { at: [0.17, 0, 0], out: 18, knee: [0.4, 0, 1] }) };
    var ws = function (y, z) { return stand({ hips: [0, y, -0.02], turn: [0, 0, 0] }, { dir: [0.1, -1, 0.42], far: 0.9, elbow: [0.5, 0, -1], palm: [0, -0.5, -1], grip: 0.1 }, flatFoot(0.12, z, 4)); };
    M['wall-sit'] = { view: 'side', hold: 1, words: ['Slide down', 'Hold still', 'Slide up'], gear: wall(-0.185), a: ws(0.86, 0.3), b: stand({ hips: [0, 0.57, -0.02] }, { at: [0.14, 0.7, 0.3], flat: 0.08, fingers: [0, -0.1, 1], palm: [0, -1, 0], elbow: [0.6, 0, -1], grip: 0.08 }, flatFoot(0.12, 0.42, 4)) };
    var H = 0.18, k = function (hy, hz, lx, rx, t) { return pose({ hips: [0, hy, hz], turn: [t || 0, 0, 0] }, Object.assign({}, hang), Object.assign({}, hang), Object.assign({ out: 5, knee: [0.05, 0, 1] }, lx), Object.assign({ out: 5, knee: [0.05, 0, 1] }, rx)); }, f = function (y, z, u) { return { at: [0.11, y, z], up: u || 0 }; };
    M['step-up'] = { view: 'side', alt: 1, words: ['Step up', 'Hold', 'Slowly down'], gear: [box([0, H / 2, 0.46], [0.75, H, 0.42], 'gray')], keys: [[0, k(0.94, 0, f(0, 0), f(0, 0))], [0.2, k(0.93, 0.02, f(0.27, 0.13, 8), f(0, 0), 3)], [0.38, k(0.92, 0.1, f(H, 0.42), f(0, 0), 8)], [0.66, k(1.0, 0.31, f(H, 0.42), f(0.1, 0.02, 34), 10)], [0.84, k(1.1, 0.4, f(H, 0.42), f(0.3, 0.2, 22), 4)], [1, k(0.94 + H, 0.42, f(H, 0.42), f(H, 0.42))]] };
  })();

  // ---- Core ----
  M['pallof-press'] = { view: 'front', yaw: 32, sides: 1, words: ['Push', 'Hold', 'Slowly back'], gear: [rod('hands', [-0.95, 1.22, 0.3], 0.006, 'dark', { flip: 1 }), rod([-0.97, 0.02, 0.3], [-0.97, 1.7, 0.3], 0.035, 'steel', { flip: 1 }), rod(off('handL', 0, 0, 0.0), off('handR', 0, 0, 0.0), 0.016)],
    a: stand({ hips: [0, 0.92, 0] }, { at: [0.035, 1.2, 0.24], elbow: [1, -0.6, 0], palm: [-1, 0, 0], grip: 0.85 }, flatFoot(0.17, 0)), b: stand({ hips: [0, 0.92, 0] }, { at: [0.035, 1.22, 0.55], elbow: [1, -0.7, 0], palm: [-1, 0, 0], grip: 0.85 }, flatFoot(0.17, 0)) };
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
  /** One foot while walking or running: on the belt from front to back, then through the air to the front. on: the part on the belt. */
  function gait(t, o) {
    t = (t % 1 + 1) % 1; var z, y = 0, up = 0, tip = 0, k;
    if (t < o.on) { k = t / o.on; z = o.front + (o.back - o.front) * k; up = o.push * Math.pow(Math.max(0, (k - 0.55) / 0.45), 1.5); tip = -o.strike * Math.pow(Math.max(0, 1 - k / 0.16), 1); }
    else { k = (t - o.on) / (1 - o.on); var e = k * k * (3 - 2 * k); z = o.back + (o.front - o.back) * e; y = o.lift * Math.pow(Math.sin(PI * Math.pow(k, 0.8)), 1.2); up = o.push * Math.max(0, 1 - k * 1.7) + 0; tip = -o.strike * Math.max(0, (k - 0.6) / 0.4); }
    return { at: [0.095, y + (o.slope || 0) * z, z], up: up, tip: [tip - (o.slope ? Math.atan(o.slope) / PI * 180 : 0), 0, 0], out: 5, knee: [0.03, 0, 1] };
  }
  function swing(s, o) { return { up: [0.16, -1, s * o.up], fore: [o.cross ? 0.12 - o.cross * Math.max(0, s) : 0.12, o.fy - Math.max(0, s) * -o.rise, o.fz + s * o.sz], elbow: [0.2, -0.3, -1], palm: [-1, 0, 0], grip: o.grip }; }
  function treadmill(sl) { var t = Math.atan(sl || 0) / PI * 180; return [box([0, -0.035, 0], [0.56, 0.07, 1.65], 'dark', -t), rod([0.33, 0.0, 0.75], [0.33, 1.08, 0.84], 0.022), rod([-0.33, 0, 0.75], [-0.33, 1.08, 0.84], 0.022), box([0, 1.12, 0.84], [0.72, 0.17, 0.05], 'gray', -24)].concat(both(function (z) { return [rod([z * 0.33, 0.95, 0.83], [z * 0.33, 0.95, 0.38], 0.018)]; })); }
  function walker(o, a, body) { return function (t) { var l = gait(t, o), r = gait(t + 0.5, o), s = wave(t + 0.22); return pose({ hips: [0, body.y + body.bob * Math.cos(t * 4 * PI + body.ph), body.z || 0], turn: [body.lean, 0, s * -body.tw], back: [0, 0, s * body.tw * 2], head: [-body.lean * 0.5, 0, -s * body.tw] }, swing(-s, a), swing(s, a), l, r); }; }
  var W = { on: 0.62, front: 0.27, back: -0.3, push: 34, strike: 16, lift: 0.075 }, WA = { up: 0.36, fy: -1, fz: 0.32, sz: 0.4, rise: 0.12, grip: 0.3 };
  M.walk = { view: 'corner', yaw: 62, loop: 1.15, gear: treadmill(0), at: walker(W, WA, { y: 0.915, bob: 0.012, ph: 0.6, lean: 2, tw: 4 }) };
  M['incline-walk'] = { view: 'side', loop: 1.25, gear: treadmill(0.16), at: walker(Object.assign({}, W, { slope: 0.16, front: 0.26, back: -0.27, lift: 0.09 }), WA, { y: 0.905, bob: 0.012, ph: 0.6, lean: 7, tw: 4 }) };
  M.run = { view: 'side', loop: 0.76, gear: treadmill(0), at: walker({ on: 0.4, front: 0.2, back: -0.34, push: 48, strike: 6, lift: 0.24 }, { up: 0.55, fy: -0.25, fz: 1, sz: 0.1, rise: 0.7, cross: 0.3, grip: 0.6 }, { y: 0.9, bob: 0.028, ph: 3.6, lean: 8, tw: 6 }) };
  M.march = { view: 'corner', loop: 1.5, at: function (t) {
    var leg = function (k) { var u = Math.max(0, wave(k)); u = u * u * (3 - 2 * u); return { at: [0.1, 0.36 * u, 0.24 * u], tip: [12 * u, 0, 0], out: 4, knee: [0.03, 0.1, 1] }; }, s = wave(t);
    return pose({ hips: [0, 0.94, 0], turn: [0, 0, 0], back: [0, 0, -s * 3] }, swing(-s * 0.9, { up: 0.42, fy: -0.35, fz: 1, sz: 0.1, rise: 0.8, grip: 0.7 }), swing(s * 0.9, { up: 0.42, fy: -0.35, fz: 1, sz: 0.1, rise: 0.8, grip: 0.7 }), leg(t), leg(t + 0.5));
  } };
  M['jumping-jacks'] = { view: 'front', loop: 1.3, at: function (t) {
    var o = (1 - Math.cos(t * 2 * PI)) / 2, air = Math.pow(Math.abs(Math.sin(t * 2 * PI)), 1.5), land = 1 - air, a = deg(8 + 148 * o);
    return stand({ hips: [0, 0.915 - 0.035 * o + 0.06 * air - 0.02 * land, 0] }, { dir: [Math.sin(a), -Math.cos(a), 0.12], far: 0.95, elbow: [0.2, 0, -1], palm: [Math.cos(a) * -1, -Math.sin(a), 0.2], grip: 0.12 }, { at: [0.07 + 0.25 * o, 0.05 * air, 0], up: 18 * air + 6, out: 8 + 6 * o, knee: [0.15, 0, 1] });
  } };
  (function () {
    var C = [0, 0.33, 0.3], R = 0.16, ped = function (t) { var a = t * 2 * PI; return [0.13, C[1] + R * Math.cos(a), C[2] + R * Math.sin(a)]; }; // turns forward: over the top to the front
    M.bike = { view: 'side', loop: 1, gear: [box([0, 0.945, -0.02], [0.2, 0.06, 0.27], 'dark'), rod([0, 0.93, -0.02], [0, 0.35, 0.18], 0.028), rod([0, 0.35, 0.18], C, 0.04), rod([0, 0.33, 0.3], [0, 1.08, 0.66], 0.03), rod([-0.24, 1.16, 0.62], [0.24, 1.16, 0.62], 0.016, 'dark'), rod([0, 1.06, 0.65], [0, 1.16, 0.62], 0.02), rod([-0.05, 0.33, 0.72], [0.05, 0.33, 0.72], 0.24, 'blue'), rod(C, [0, 0.33, 0.72], 0.025), rod([0, 0.35, 0.2], [0, 0.04, -0.3], 0.03), rod([0, 0.33, 0.72], [0, 0.04, 0.9], 0.03), rod([-0.24, 0.03, -0.3], [0.24, 0.03, -0.3], 0.028, 'dark'), rod([-0.24, 0.03, 0.9], [0.24, 0.03, 0.9], 0.028, 'dark'), rod([-0.08, 0.33, 0.3], [0.08, 0.33, 0.3], 0.03, 'dark')].concat(both(function (z, s) { return [rod([z * 0.08, C[1], C[2]], { of: { pt: s }, o: [z * -0.05, 0, 0] }, 0.013), box({ pt: s }, [0.1, 0.022, 0.09], 'dark')]; })),
      at: function (t) { var l = ped(t), r = ped(t + 0.5), f = function (p, k) { var u = 9 + 11 * Math.sin(k * 2 * PI + PI + 0.4), an = u; return { at: [0.13, p[1] + 0.011, p[2] - 0.139], up: an, out: 0, knee: [0.02, 0.3, 1] }; };
        return Object.assign(pose({ hips: [0, 1.055, 0], turn: [24, 0, 0], back: [8, 0, 0], head: [-22, 0, 0] }, { at: [0.2, 1.185, 0.6], elbow: [0.6, -1, -0.3], palm: [0, -1, 0.1], grip: 0.8 }, { at: [0.2, 1.185, 0.6], elbow: [0.6, -1, -0.3], palm: [0, -1, 0.1], grip: 0.8 }, f(l, t), f(r, t + 0.5)), { pts: { L: l, R: flip(r) } }); } };
    var ell = function (t) { var a = t * 2 * PI; return [0.12, 0.3 + 0.1 * Math.cos(a), 0.02 + 0.22 * Math.sin(a)]; };
    M.elliptical = { view: 'side', loop: 1.5, gear: [box([0, 0.03, 0.1], [0.55, 0.06, 1.5], 'dark'), rod([0, 0.05, 0.72], [0, 1.3, 0.6], 0.035), box([0, 1.34, 0.6], [0.3, 0.18, 0.04], 'gray', -20), rod([-0.06, 0.32, -0.62], [0.06, 0.32, -0.62], 0.26, 'blue')].concat(both(function (z, s) { return [box({ of: { pt: s }, o: [0, -0.02, 0.06] }, [0.14, 0.035, 0.36], 'gray'), rod({ of: { pt: s }, o: [0, -0.03, 0.2] }, { pt: s + 'j' }, 0.018), rod({ pt: s + 'j' }, off('hand' + s, 0, 0.06, 0), 0.018), rod({ of: { pt: s }, o: [0, -0.03, -0.1] }, [z * 0.09, 0.32, -0.62], 0.018)]; })),
      at: function (t) { var l = ell(t), r = ell(t + 0.5), h = function (p) { var k = (p[2] - 0.02) / 0.22; return { at: [0.24, 1.2 + 0.02 * k, 0.4 - 0.13 * k], elbow: [0.5, -1, -0.5], palm: [-1, 0, 0], grip: 0.9 }; }, f = function (p) { return { at: p, up: 0, tip: [6 * (p[2] - 0.02) / -0.22 + 3, 0, 0], out: 0, knee: [0.03, 0, 1] }; };
        var j = function (p) { var k = (p[2] - 0.02) / 0.22; return [0.2, 0.62, 0.52 - 0.03 * k]; }; return Object.assign(pose({ hips: [0, 1.148 + 0.012 * Math.cos(t * 4 * PI), 0], turn: [5, 0, 0], head: [-3, 0, 0], back: [0, 0, wave(t) * 5] }, h(l), h(r), f(l), f(r)), { pts: { L: l, R: flip(r), Lj: j(l), Rj: flip(j(r)) } }); } };
    var foot = { ankle: [0.12, 0.27, 0.62], tip: [-42, 0, 0], out: 3, knee: [0.05, 1, 0.2] }, ro = function (z, t, h) { return sym({ hips: [0, 0.4, z], turn: [t, 0, 0], back: [t > 0 ? 6 : 0, 0, 0], head: [-t * 0.5, 0, 0] }, h, foot); }, bar = function (y, z, e) { return { at: [0.16, y, z], elbow: e, palm: [0, -1, 0], grip: 0.9 }; };
    M.rowing = { view: 'side', loop: 2.6, words: ['Legs, then arms', 'Slowly back'], gear: [box([0, 0.2, -0.05], [0.12, 0.08, 1.75], 'gray'), box({ of: 'hips', o: [0, -0.115, 0] }, [0.32, 0.055, 0.28], 'blue'), box([0, 0.23, 0.74], [0.4, 0.05, 0.36], 'dark', -42), rod([-0.09, 0.42, 1.02], [0.09, 0.42, 1.02], 0.26, 'blue'), rod(off('handL', 0.07, 0, 0), off('handR', -0.07, 0, 0), 0.014), rod('hands', [0, 0.55, 0.86], 0.006, 'dark'), rod([0, 0.18, -0.85], [0, 0.02, -0.85], 0.03), rod([0, 0.2, 0.9], [0, 0.02, 0.95], 0.03)],
      keys: [[0, ro(0.13, 22, bar(0.72, 0.68, [0.4, -1, 0]))], [0.22, ro(-0.12, 18, bar(0.72, 0.42, [0.4, -1, 0]))], [0.33, ro(-0.2, -4, bar(0.74, 0.18, [0.4, -0.9, -0.4]))], [0.44, ro(-0.205, -14, bar(0.7, -0.09, [0.5, -0.5, -1]))], [0.5, ro(-0.205, -14, bar(0.7, -0.09, [0.5, -0.5, -1]))], [0.62, ro(-0.2, -2, bar(0.72, 0.2, [0.4, -0.9, -0.4]))], [0.74, ro(-0.17, 16, bar(0.72, 0.36, [0.4, -1, 0]))], [1, ro(0.13, 22, bar(0.72, 0.68, [0.4, -1, 0]))]] };
    // The steps come down; each foot rides one down, then goes up two. In half a round the machine moves one step.
    var SH = 0.2, SD = 0.27, LOW = 0.12, ON = 0.56, st = function (t) {
      t = (t % 1 + 1) % 1; var top = 2 * ON, k, n, foot = function (n) { return [LOW + SH * n, 0.02 + SD * (n - top / 2)]; }, p;
      if (t < ON) { p = foot(top - 2 * t); return { at: [0.11, p[0], p[1] - 0.05], up: 24 * Math.max(0, (t / ON - 0.72) / 0.28), out: 4, knee: [0.03, 0.1, 1] }; }
      k = (t - ON) / (1 - ON); n = soft(k) * top; p = foot(n); return { at: [0.11, LOW + SH * soft(k * 1.4) * top + 0.07 * Math.sin(PI * k), p[1] - 0.05 - 0.05 * Math.sin(PI * k)], up: 24 * Math.max(0, 1 - k * 2.2), out: 4, knee: [0.03, 0.1, 1] };
    };
    M.stairs = { view: 'side', loop: 2.2, steps: function (t) { var l = [], i, n; for (i = -1; i < 4; i++) { n = i + 2 * ON - Math.floor(2 * ON) - (2 * t) % 1; l.push([LOW + SH * n, 0.02 + SD * (n - ON)]); } return l; },
      gear: [{ s: 'steps', size: [0.6, SH, SD + 0.02] }, box([0, 0.45, 0.62], [0.7, 0.9, 0.34], 'gray')].concat(both(function (z) { return [box([z * 0.33, 0.14, 0.1], [0.05, 0.28, 1.1], 'dark'), rod([z * 0.33, 0.2, 0.62], [z * 0.33, 1.5, 0.62], 0.022), rod([z * 0.33, 1.18, 0.0], [z * 0.33, 1.4, 0.62], 0.02), rod([z * 0.33, 1.18, 0.0], [z * 0.33, 0.2, -0.3], 0.022)]; })),
      at: function (t) { var r = { at: [0.33, 1.29, 0.31], elbow: [0.6, -0.7, -0.6], palm: [0, -1, 0], grip: 0.5 }; return pose({ hips: [0, 1.04 + 0.012 * Math.cos(t * 4 * PI), 0.03], turn: [7, 0, 0], head: [-4, 0, 0] }, r, r, st(t), st(t + 0.5)); } };
  })();
  var NEUTRAL = stand({}, hang);

  // ---- From one position to another ----
  var DIRS = { dir: 1, up: 1, fore: 1, elbow: 1, palm: 1, fingers: 1, thigh: 1, shin: 1, knee: 1 };
  /** Softly from direction a to b, as an arc. */
  function arc(a, b, t) { var x = E.norm(a), y = E.norm(b), d = Math.max(-1, Math.min(1, E.dot(x, y))), w = Math.acos(d), s = Math.sin(w); return s < 0.02 ? E.norm(E.mix(x, y, t)) : E.mix([0, 0, 0], E.add(x.map(function (v) { return v * Math.sin((1 - t) * w) / s; }), y, Math.sin(t * w) / s), 1); }
  function mixIn(a, b, t, k) {
    if (a === b || b == null) return a; if (a == null) return b;
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
    if (Array.isArray(a) && Array.isArray(b)) return k === 'q' ? E.slerp(a, b, t) : (DIRS[k] && a.length === 3) ? arc(a, b, t) : E.mix(a, b, t);
    if (typeof a === 'object' && typeof b === 'object') { var o = {}, n; for (n in a) o[n] = mixIn(a[n], b[n], t, n); for (n in b) if (!(n in a)) o[n] = b[n]; return o; }
    return t < 0.5 ? a : b;
  }
  /** Two positions that place the arms or legs in the same way can be mixed. Others (a hand that lets go) are blended by coach3d.js, bone by bone. */
  function same(a, b) { var kind = function (h) { return h.on ? 'on' : h.at ? 'at' : h.up ? 'up' : h.dir ? 'dir' : h.thigh ? 'thigh' : 'ankle'; }; return ['L', 'R'].every(function (s) { return kind(a[s].hand) === kind(b[s].hand) && kind(a[s].foot) === kind(b[s].foot); }); }
  function soft(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  /** The body at u (0: start, 1: finish) as bones. right: the other side. */
  function body(B, id, u, right) {
    var m = M[id], a, b, i, k = m.keys, t = u;
    if (m.at) a = m.at(u);
    else if (k) { for (i = 0; i < k.length - 2 && u > k[i + 1][0]; i++); a = k[i][1]; b = k[i + 1][1]; t = (u - k[i][0]) / (k[i + 1][0] - k[i][0]); t = m.loop ? soft(t) : t; }
    else { a = m.a; b = m.b; }
    if (right) { a = mirror(a); if (b) b = mirror(b); }
    if (!b || same(a, b)) { var o = b ? mixIn(a, b, t) : a, r = E.place(B, o); r.pts = o.pts || null; r.hips = o.hips; return r; }
    var x = E.place(B, a), y = E.place(B, b), z = E.between(B, x, y, t); z.miss = {}; z.hips = E.mix(a.hips, b.hips, t); return z;
  }

  // ---- The timer moves the person ----
  var EFFORT = { 6: [2, 1, 3], 8: [3, 1, 4] };
  /**
   * What the person does at this moment: { u, right, word, rep, of, over }. It is always the same for the same moment.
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
      return { u: soft(x / into), right: !!s.right, word: x < into ? w[0] : w[1], breathe: x > into };
    }
    if (m.hold) T = [3, 3, 3];
    if (s.mode === 'show') T = m.hold ? T : EFFORT[8];
    var parts = m.down ? [T[2], T[1], T[0]] : T, all = T[0] + T[1] + T[2], two = m.sides || m.alt, reps = (s.reps || 0) * (two ? 2 : 1), from = s.mode === 'set' && s.from || { ms: 0, n: 0 };
    x = Math.max(0, ms - from.ms) / 1000; n = Math.floor(x / all); r = x - n * all; n += from.n;
    if (s.mode === 'set' && reps && n >= reps) return { u: 0, right: !!m.sides, word: 'Tap Done when you finish', rep: s.reps, of: s.reps, n: reps, over: true };
    u = r < parts[0] ? soft(r / parts[0]) : r < parts[0] + parts[1] ? 1 : 1 - soft((r - parts[0] - parts[1]) / parts[2]);
    var second = m.sides && (s.mode === 'show' ? n % 4 > 1 : !!s.reps && n >= s.reps);
    return { u: u, right: !!(m.alt ? n % 2 : second), word: r < parts[0] ? w[0] : r < parts[0] + parts[1] ? w[1] : w[2], rep: s.mode === 'set' ? (m.sides && s.reps ? n % s.reps : m.alt ? Math.floor(n / 2) : n) + 1 : 0, of: s.reps || 0, n: n, side: two && s.mode === 'set' ? ((m.alt ? n % 2 : second) ? 'right' : 'left') : '' };
  }
  /** Rounds of a cardio movement until now: slower in the first and the last minute. */
  function turns(m, ms, len, show) {
    var s = ms / 1000, r = 0.72, first = Math.min(60, len / 3000), n; if (show || !len) return s / m.loop * r;
    n = Math.min(s, first) * r + Math.max(0, Math.min(s, len / 1000 - first) - first) + Math.max(0, s - Math.max(first, len / 1000 - first)) * r;
    return n / m.loop;
  }
  return { ALL: M, at: at, body: body, mirror: mirror, neutral: NEUTRAL, turns: turns };
})(globalThis.EasyBody);
