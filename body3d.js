/*
 * Where every bone of the 3D person is, for one position of the body. Only numbers: no page and no three.js, so the tests can run it.
 *
 * At rest every bone looks the same way as the world: x to the person's left, y up, z to the front (tools/make-person.mjs makes it so).
 * A position (see moves.js) says where the hips, hands and feet are, and where elbows and knees point. The arms and legs follow from that
 * (two-bone IK), so feet stay on the floor and hands stay on the handles. A bend of the back is spread over the 5 bones of the spine.
 */
globalThis.EasyBody = (function () {
  'use strict';
  var RAD = Math.PI / 180;
  // ---- Vectors [x, y, z] and rotations [x, y, z, w] ----
  function add(a, b, k) { k = k == null ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function mix(a, b, t) { return a.map(function (x, i) { return x + (b[i] - x) * t; }); }
  /** The part of a that is square to n. */
  function flat(a, n) { return add(a, n, -dot(a, n)); }
  function mul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
  function inv(q) { return [-q[0], -q[1], -q[2], q[3]]; }
  function turn(axis, deg) { var s = Math.sin(deg * RAD / 2), a = norm(axis); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(deg * RAD / 2)]; }
  function rot(q, v) { var t = cross(q, v); t = [t[0] * 2, t[1] * 2, t[2] * 2]; return add(add(v, t, q[3]), cross(q, t)); }
  function slerp(a, b, t) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, x, k, m; d = Math.min(1, Math.abs(d)); x = Math.acos(d);
    if (x < 1e-4) { k = 1 - t; m = t * s; } else { k = Math.sin((1 - t) * x) / Math.sin(x); m = Math.sin(t * x) / Math.sin(x) * s; }
    var q = [a[0] * k + b[0] * m, a[1] * k + b[1] * m, a[2] * k + b[2] * m, a[3] * k + b[3] * m], l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]); return q.map(function (v) { return v / l; });
  }
  /** The shortest turn from direction a to direction b. */
  function aim(a, b) {
    var d = dot(a, b), c = cross(a, b);
    if (d < -0.9999) return turn(Math.abs(a[0]) < 0.9 ? flat([1, 0, 0], a) : flat([0, 1, 0], a), 180);
    var l = Math.sqrt(len(c) * len(c) + (1 + d) * (1 + d)); return [c[0] / l, c[1] / l, c[2] / l, (1 + d) / l];
  }
  /** The turn that brings direction a to b, and the side direction n to m. */
  function frame(a, n, b, m) {
    var q = aim(a, b), x = rot(q, norm(flat(n, a))), y = norm(flat(m, b)), s = dot(cross(x, y), b), c = Math.max(-1, Math.min(1, dot(x, y)));
    return mul(turn(b, Math.atan2(s, c) / RAD), q);
  }
  /** Degrees: forward (nod), to the left side, turn to the left. */
  function bend(b) { return mul(mul(turn([0, 1, 0], b[2] || 0), turn([0, 0, 1], -(b[1] || 0))), turn([1, 0, 0], b[0] || 0)); }

  // ---- The person ----
  /** bones: [{ n: name, p: parent, at: [x, y, z] }] and end, from person.bin. Gives everything that place() needs. */
  function make(bones, end) {
    var B = { bones: bones, end: end, id: {} }; bones.forEach(function (b, i) { B.id[b.n] = i; });
    var at = function (n) { return bones[B.id[n]].at; };
    B.at = at; B.hip = mix(at('upperleg01.L'), at('upperleg01.R'), 0.5);
    B.side = {};
    ['L', 'R'].forEach(function (s) {
      var S = at('upperarm01.' + s), E = at('lowerarm01.' + s), H = at('wrist.' + s), K = at('finger3-1.' + s), hand = norm(sub(K, H)), f2 = at('finger2-1.' + s), f5 = at('finger5-1.' + s), palm = norm(flat(cross(sub(f5, f2), hand), hand));
      if (dot(palm, sub(at('finger3-3.' + s), K)) < 0) palm = [-palm[0], -palm[1], -palm[2]]; // the fingers bend to the palm
      var h = at('upperleg01.' + s), k = at('lowerleg01.' + s), f = at('foot.' + s), t = at('toe1-1.' + s), toe = norm([t[0] - f[0], 0, t[2] - f[2]]);
      B.side[s] = {
        S: S, arm: [len(sub(E, S)), len(sub(H, E))], up: norm(sub(E, S)), fore: norm(sub(H, E)), hinge: norm(cross(norm(sub(E, S)), norm(sub(H, E)))), hand: hand, palm: palm, across: norm(cross(palm, hand)),
        // The middle of the closed hand, seen from the wrist.
        grip: add(add([0, 0, 0], hand, len(sub(K, H)) * 0.86), palm, 0.03),
        h: h, leg: [len(sub(k, h)), len(sub(f, k))], thigh: norm(sub(k, h)), shin: norm(sub(f, k)), knee: [1, 0, 0], foot: f, toe: toe, ball: sub(t, f), heel: f[1]
      };
    });
    return B;
  }
  /** Two bones from A to T, lengths a and b; the joint points to pole. Gives the joint and the end that can really be reached. */
  function ik(A, T, a, b, pole) {
    var d = sub(T, A), l = len(d), max = (a + b) * 0.9995, min = Math.abs(a - b) * 1.02 + 0.01, n = l > 1e-6 ? [d[0] / l, d[1] / l, d[2] / l] : [0, -1, 0], miss = Math.max(0, l - max, min - l);
    l = Math.max(min, Math.min(max, l));
    var x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), p = norm(flat(pole, n));
    if (len(flat(pole, n)) < 1e-4) p = norm(flat([0, 0, 1], n));
    return { J: add(add(A, n, x), p, h), T: add(A, n, l), hinge: norm(cross(p, n)), miss: miss };
  }

  /** The hinge of a joint: from the bend, and for a straight arm or leg from where the joint looks. In between a bit of both, so nothing jumps. */
  function hingeOf(bent, look) { var l = len(bent), k = Math.max(0, Math.min(1, (l - 0.03) / 0.25)); k = k * k * (3 - 2 * k); return norm(k === 0 ? look : k === 1 ? bent : add(mix([0, 0, 0], norm(look), 1 - k), norm(bent), k)); }

  /**
   * Bones for a position. Gives { q: turn of each bone, p: place of each bone, miss: how far a hand or foot is from where it should be }.
   * hips [x, y, z] (the middle between the hip joints), turn [forward, side, turn], back and head [forward, side, turn] in degrees,
   * L and R: { hand, foot } (see moves.js).
   */
  function place(B, o) {
    var n = B.bones.length, q = new Array(n), p = new Array(n), id = B.id, miss = {}, set = function (name, Q, P) { q[id[name]] = Q; p[id[name]] = P; };
    var follow = function (name, Q, from, at0) { set(name, Q, add(from, rot(Q, sub(B.at(name), at0)))); };
    var Qh = o.q || bend(o.turn || [0, 0, 0]), hips = o.hips, back = o.back || [0, 0, 0], low = o.low || [0, 0, 0];
    set('root', Qh, add(hips, rot(Qh, sub(B.at('root'), B.hip))));
    // The spine: a fifth of the bend in each bone.
    var prev = 'root', Q = Qh, P = p[id.root], i, name, chain = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'];
    for (i = 0; i < 5; i++) { name = chain[i]; P = add(P, rot(Q, sub(B.at(name), B.at(prev)))); Q = mul(Qh, bend([back[0] * (i + 1) / 5 + low[0] * [0.5, 1, 0.8, 0.4, 0][i], back[1] * (i + 1) / 5, back[2] * (i + 1) / 5])); set(name, Q, P); prev = name; }
    var Qc = Q, head = o.head || [0, 0, 0], chest = function (v) { return add(p[id.spine01], rot(Qc, sub(v, B.at('spine01')))); };
    chain = ['neck01', 'neck02', 'neck03', 'head'];
    for (i = 0; i < 4; i++) { name = chain[i]; P = add(P, rot(Q, sub(B.at(name), B.at(prev)))); Q = mul(Qc, bend(head.map(function (d) { return d * [0.3, 0.55, 0.8, 1][i]; }))); set(name, Q, P); prev = name; }

    // A hand can hold the other arm, a knee or a foot (on): the side it holds comes first.
    var legs = {}, first = o.L.hand.on && o.L.hand.on.of === 'R' ? ['R', 'L'] : ['L', 'R'], spot = function (a) { var i = id[a.on.b]; return add(p[i], rot(q[i], a.on.o || [0, 0, 0])); };
    ['L', 'R'].forEach(function (s) { legs[s] = leg(s); });
    first.forEach(arm);
    function arm(s) {
      var M = B.side[s], z = s === 'L' ? 1 : -1, a = o[s].hand;
      // ---- The arm ----
      var inChest = a.in === 'chest', world = function (v) { return inChest ? rot(Qc, v) : v; }, S0 = chest(M.S), pole = world(a.elbow), grip = a.grip == null ? 0.25 : a.grip, L = M.arm[0] + M.arm[1], T, goal = a.on ? spot(a) : a.at ? (inChest ? chest(a.at) : a.at) : null;
      var d = goal ? sub(goal, S0) : a.up ? add(world(norm(a.up)).map(function (x) { return x * M.arm[0]; }), world(norm(a.fore)), M.arm[1]) : world(a.dir), d0 = rot(inv(Qc), norm(d)), far = goal || a.up ? Math.min(1, len(d) / L) : a.far;
      // The shoulder comes along when the arm goes up or far to the front.
      var lift = Math.max(0, d0[1] + 0.15) * 24 + (a.shrug || 0), forth = Math.max(-0.6, d0[2]) * 14 * far + (a.forth || 0), Qs = mul(Qc, mul(turn([0, 0, 1], z * lift), turn([0, 1, 0], -z * forth)));
      var C = chest(B.at('clavicle.' + s)); set('clavicle.' + s, Qs, C);
      var S = add(C, rot(Qs, sub(M.S, B.at('clavicle.' + s)))), Qn, r, k, w, palm, dir;
      if (!goal) T = a.up ? add(S, d) : add(S, norm(d), L * a.far);
      dir = a.fingers ? norm(world(a.fingers)) : null;
      // The wrist is where the grip and the hand put it; the hand can follow the forearm, so look a few times.
      for (k = 0, w = T || goal; k < (goal ? 6 : 1); k++) {
        if (a.up) { var uu = world(norm(a.up)), ff = world(norm(a.fore)), hg = cross(uu, ff); r = { J: add(S, uu, M.arm[0]), T: T, hinge: hingeOf(hg, cross(flat(pole, uu), uu)), miss: 0 }; }
        else r = ik(S, w, M.arm[0], M.arm[1], pole);
        var fore = norm(sub(r.T, r.J)), hand = dir || fore; if (a.bent) hand = norm(add(fore, world(a.bent), 1));
        palm = a.palm === 'flex' ? cross(r.hinge, fore) : a.palm === 'ext' ? cross(fore, r.hinge) : world(a.palm || [0, -1, 0]); if (len(flat(palm, hand)) < 0.05) palm = add(palm, r.hinge, 0.3);
        Qn = frame(M.hand, M.palm, hand, palm);
        if (goal) w = sub(goal, rot(Qn, a.flat ? [M.hand[0] * a.flat, M.hand[1] * a.flat, M.hand[2] * a.flat] : M.grip));
      }
      miss[s + 'hand'] = goal ? len(sub(add(r.T, sub(goal, w)), goal)) : 0;
      var up = norm(sub(r.J, S)), low1 = norm(sub(r.T, r.J)), Qu = frame(M.up, M.hinge, up, r.hinge), Qsw = mul(aim(rot(Qs, M.up), up), Qs), Qf = frame(M.fore, M.hinge, low1, r.hinge);
      set('upperarm01.' + s, slerp(Qsw, Qu, 0.5), S); set('upperarm02.' + s, Qu, add(S, up, len(sub(B.at('upperarm02.' + s), M.S))));
      set('lowerarm01.' + s, Qf, r.J);
      var Qt = mul(aim(rot(Qn, M.fore), low1), Qn); set('lowerarm02.' + s, slerp(Qf, Qt, 0.6), add(r.J, low1, len(sub(B.at('lowerarm02.' + s), B.at('lowerarm01.' + s)))));
      set('wrist.' + s, Qn, r.T);
      // The thumb lies beside a flat hand, or goes over the fingers of a closed hand.
      function thumb(k) {
        var n = 'finger1-', t = sub(B.at(n + '2.' + s), B.at(n + '1.' + s)), out = norm(flat(flat(t, M.hand), M.palm)), d = k === 1 ? t : sub(B.at(n + '3.' + s), B.at(n + '2.' + s)), V = function (h, p, o) { return norm(add(add(add([0, 0, 0], M.hand, h), M.palm, p), out, o)); };
        return a.flat ? aim(norm(d), V(0.75, -0.05, 0.65)) : slerp([0, 0, 0, 1], aim(norm(d), k === 1 ? V(0.6, 0.75, 0.25) : k === 2 ? V(0.4, 0.45, -0.75) : V(0.1, 0.1, -1)), grip);
      }
      // The fingers close around an axis across the hand; the thumb closes over them.
      var axis = cross(M.hand, M.palm), F = [0, 0, 0, 0];
      for (var j = 1; j <= 5; j++) for (k = 1; k <= 3; k++) {
        var fn = 'finger' + j + '-' + k + '.' + s, deg = j === 1 ? 0 : [grip * 68, grip * 160, grip * 215][k - 1], Qg = j === 1 ? thumb(k) : turn(axis, deg);
        F[k] = fn; var par = k === 1 ? 'wrist.' + s : F[k - 1]; set(fn, mul(Qn, Qg), add(p[id[par]], rot(q[id[par]], sub(B.at(fn), B.at(par)))));
      }
    }
    function leg(s) {
      var M = B.side[s], z = s === 'L' ? 1 : -1, f = o[s].foot, r, up, low1, Qu, Qf, Qsw;
      var H = add(hips, rot(Qh, sub(M.h, B.hip))), Qr = mul(turn([0, 1, 0], z * (f.out == null ? 6 : f.out)), aim(M.toe, [0, 0, 1])), Q0 = f.q || mul(bend(f.tip || [0, 0, 0]), Qr), A;
      // at: the floor under the ankle when the foot is flat. up: degrees of the heel off the floor, on the ball of the foot.
      if (f.thigh) { // straight from the directions of the thigh and the shin
        var t1 = norm(f.thigh), t2 = norm(f.shin), hh = cross(t1, t2), kn = f.knee || [0, 0, 1]; r = { J: add(H, t1, M.leg[0]), miss: 0 }; r.T = add(r.J, t2, M.leg[1]);
        r.hinge = hingeOf(hh, cross(flat(kn, t1), t1));
      } else {
      A = f.ankle || add(f.at, rot(Q0, [0, M.heel, 0]));
      if (f.up) { var ball = add(A, rot(Q0, M.ball)); ball = add(ball, rot(Q0, [0, -M.foot[1] - M.ball[1] + 0.02, 0])); Q0 = mul(turn(rot(Q0, cross([0, 1, 0], M.toe)), f.up), Q0); A = add(ball, rot(Q0, [-M.ball[0], M.foot[1] - 0.02, -M.ball[2]])); }
      r = ik(H, A, M.leg[0], M.leg[1], f.knee || [0, 0, 1]);
      }
      miss[s + 'foot'] = r.miss;
      up = norm(sub(r.J, H)); low1 = norm(sub(r.T, r.J));
      // A knee has its hinge across the body: the front of the shin follows the knee.
      Qu = frame(M.thigh, M.knee, up, r.hinge); Qf = frame(M.shin, M.knee, low1, r.hinge); Qsw = mul(aim(rot(Qh, M.thigh), up), Qh);
      set('upperleg01.' + s, slerp(Qsw, Qu, 0.6), H); if (f.follow != null) Q0 = mul(turn(r.hinge, f.follow === true ? 0 : f.follow), Qf); set('upperleg02.' + s, Qu, add(H, up, len(sub(B.at('upperleg02.' + s), M.h))));
      set('lowerleg01.' + s, Qf, r.J); set('lowerleg02.' + s, slerp(Qf, mul(aim(rot(Q0, M.shin), low1), Q0), 0.4), add(r.J, low1, len(sub(B.at('lowerleg02.' + s), B.at('lowerleg01.' + s)))));
      set('foot.' + s, Q0, r.T);
      set('toe1-1.' + s, f.up || f.curl ? mul(turn(rot(Q0, cross([0, 1, 0], M.toe)), -(f.curl || f.up * 0.9)), Q0) : Q0, add(r.T, rot(Q0, M.ball)));
    }
    return { q: q, p: p, miss: miss };
  }

  /** From one body to another, for a soft change of exercise: the turns of the joints blend, so arms and legs keep their length. */
  function between(B, a, b, t) {
    var q = [], p = [], i, par, la, lb;
    for (i = 0; i < B.bones.length; i++) {
      par = B.bones[i].p;
      if (par < 0) { q[i] = slerp(a.q[i], b.q[i], t); p[i] = mix(a.p[i], b.p[i], t); continue; }
      la = mul(inv(a.q[par]), a.q[i]); lb = mul(inv(b.q[par]), b.q[i]); q[i] = mul(q[par], slerp(la, lb, t));
      p[i] = add(p[par], rot(q[par], mix(rot(inv(a.q[par]), sub(a.p[i], a.p[par])), rot(inv(b.q[par]), sub(b.p[i], b.p[par])), t)));
    }
    return { q: q, p: p };
  }
  /** The middle of a closed hand, for the things it holds. */
  function gripAt(B, body, s) { var i = B.id['wrist.' + s]; return add(body.p[i], rot(body.q[i], B.side[s].grip)); }

  return { make: make, place: place, between: between, gripAt: gripAt, ik: ik, bend: bend, turn: turn, mul: mul, inv: inv, rot: rot, slerp: slerp, aim: aim, add: add, sub: sub, dot: dot, cross: cross, len: len, norm: norm, mix: mix, flat: flat };
})();
