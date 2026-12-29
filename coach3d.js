/*
 * Draws the 3D person with three.js. It loads only when a page with the person opens.
 * body3d.js puts the bones in place, moves.js says how the exercise goes, and timer.js says where in the exercise we are.
 */
globalThis.EasyCoach3D = (function () {
  'use strict';
  var E = globalThis.EasyBody, M = globalThis.EasyMoves, T = null, B = null, FILE = null, loading = null, V = null;
  var COLOR = { frame: '5C6B8C', steel: 'AEBAD0', dark: '2C3752', plate: '3F4B69', blue: '2F66F0', screen: '8FD0FF', mat: '7FA4EE', wall: 'E6EFFA', band: 'F2A900' };
  var YAW = { front: 0, corner: 38, side: 80 }, FOV = 24, BLEND = 600;

  /** Load three.js and the person, once. */
  function load() {
    if (loading) return loading;
    loading = Promise.all([import('./vendor/three-easyfit.js'), fetch('vendor/person.bin').then(function (r) { if (!r.ok) throw Error('person'); return r.arrayBuffer(); })]).then(function (l) {
      T = l[0]; FILE = l[1]; var n = new DataView(FILE).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(FILE, 4, n)));
      B = E.make(h.bones, h.end); B.head = h; B.from = 4 + n;
    });
    loading.catch(function () { loading = null; });
    return loading;
  }
  /** Is there 3D on this phone? Looked up once, and closed again: a browser allows only about 16 open 3D pictures. */
  var able = null;
  function can() {
    if (able == null) try { var g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_lose_context'); able = !!g; if (x) x.loseContext(); } catch (e) { able = false; }
    return able;
  }

  // ---- The person ----
  function person() {
    var h = B.head, n = h.n, o = B.from, take = function (C, k) { var a = new C(FILE.slice(o, o + k * C.BYTES_PER_ELEMENT)); o += k * C.BYTES_PER_ELEMENT; return a; };
    var p = take(Int16Array, n * 3), nor, si, sw, col, zone, idx, pos = new Float32Array(n * 3), i, c = new T.Color(), rgb = new Float32Array(n * 3), aux = new Uint8Array(n * 4);
    o += (4 - n * 6 % 4) % 4; nor = take(Int8Array, n * 4); si = take(Uint8Array, n * 4); sw = take(Uint8Array, n * 4); col = take(Uint8Array, n * 4); zone = take(Uint8Array, n * 4); idx = take(Uint16Array, h.t * 3);
    for (i = 0; i < n * 3; i++) pos[i] = p[i] / 32767 * h.box + (i % 3 === 1 ? h.up : 0);
    for (i = 0; i < n; i++) { c.setRGB(col[i * 4] / 255, col[i * 4 + 1] / 255, col[i * 4 + 2] / 255, T.SRGBColorSpace); rgb[i * 3] = c.r; rgb[i * 3 + 1] = c.g; rgb[i * 3 + 2] = c.b; aux[i * 4] = col[i * 4 + 3]; }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.setIndex(new T.BufferAttribute(idx, 1));
    g.setAttribute('aux', new T.BufferAttribute(aux, 4, true));
    var mesh = new T.SkinnedMesh(g, bodyMaterial()), root = new T.Group(), bones = h.bones.map(function (b) { var x = new T.Bone(); x.position.fromArray(b.at); root.add(x); return x; });
    root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones), new T.Matrix4()); mesh.frustumCulled = false; mesh.bindMode = T.DetachedBindMode; mesh.bindMatrixInverse.identity();
    mesh.castShadow = mesh.receiveShadow = true;
    return { mesh: mesh, root: root, bones: bones, zone: zone, aux: aux };
  }
  /** Skin that shows its relief, and the working muscles: they light up and swell a little with the effort (0 to 1). */
  function bodyMaterial() {
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide }), u = V.uni = { effort: { value: 0 }, hot: { value: new T.Color('#FF6A13') }, cool: { value: new T.Color('#3D7BFF') }, rim: { value: new T.Color('#DCE8FF') } };
    m.onBeforeCompile = function (s) {
      s.uniforms.effort = u.effort; s.uniforms.hot = u.hot; s.uniforms.cool = u.cool; s.uniforms.rim = u.rim;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aux; varying vec4 vAux; uniform float effort;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; transformed += objectNormal * aux.y * effort * 0.0075;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vAux; uniform float effort; uniform vec3 hot, cool, rim;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat fold = mix(0.52, 1.12, vAux.x); diffuseColor.rgb *= fold; float lit = smoothstep(0.03, 0.95, vAux.y), calm = smoothstep(0.03, 0.95, vAux.z); diffuseColor.rgb = mix(diffuseColor.rgb, hot * mix(0.6, 1.1, vAux.x), lit * (0.82 + 0.18 * effort)); diffuseColor.rgb = mix(diffuseColor.rgb, cool * mix(0.65, 1.1, vAux.x), calm * (0.8 + 0.2 * effort));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hot * lit * (0.06 + 0.16 * effort) + cool * calm * (0.04 + 0.1 * effort);')
        .replace('#include <opaque_fragment>', 'outgoingLight += rim * 0.30 * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 3.0);\n#include <opaque_fragment>');
    };
    return m;
  }
  /** The muscles of this exercise, as in plus.js: orange works, blue is stretched. */
  function light(id) {
    var h = B.head.zones, w = (globalThis.EasyPlus && globalThis.EasyPlus.WORK[id]) || {}, st = M.ALL[id] && M.ALL[id].feel || null, k = h.map(function (z) { return st ? (st.indexOf(z) >= 0 ? 1 : 0) : w[z] ? 0.25 + 0.75 * w[z] : 0; }), z = V.p.zone, a = V.p.aux, i, x;
    for (i = 0; i < a.length; i += 4) { x = Math.min(1, (z[i] ? k[z[i] - 1] * z[i + 1] / 255 : 0) + (z[i + 2] ? k[z[i + 2] - 1] * z[i + 3] / 255 : 0)) * 255; a[i + 1] = st ? 0 : x; a[i + 2] = st ? x : 0; }
    V.p.mesh.geometry.attributes.aux.needsUpdate = true; V.lit = id;
  }

  // ---- The things around the person ----
  function material(c) { return V.mats[c] = V.mats[c] || new T.MeshStandardMaterial({ color: '#' + (COLOR[c] || c), roughness: { steel: 0.32, frame: 0.42, plate: 0.5, dark: 0.6, screen: 0.3 }[c] || 0.7, emissive: c === 'screen' ? '#2E7BD6' : '#000000', transparent: c === 'wall', opacity: c === 'wall' ? 0.62 : 1 }); }
  /** A box with round edges. */
  function roundBox(x, y, z, round) {
    var r = Math.min(round || 0.012, x / 2.01, y / 2.01, z / 2.01), n = 5, pos = [], nor = [], idx = [], dims = [x / 2 - r, y / 2 - r, z / 2 - r];
    for (var ax = 0; ax < 3; ax++) for (var s = -1; s <= 1; s += 2) {
      var base = pos.length / 3, u = (ax + 1) % 3, v = (ax + 2) % 3;
      for (var i = 0; i <= n; i++) for (var j = 0; j <= n; j++) {
        var d = [0, 0, 0], q = [0, 0, 0]; d[ax] = s; var a = [-1, -0.7, -0.35, 0.35, 0.7, 1]; d[u] = i < 3 ? a[i] * 1 : a[i]; d[v] = a[j];
        var cu = i < 3 ? -1 : 1, cv = j < 3 ? -1 : 1, e = [0, 0, 0]; e[ax] = s; e[u] = i < 3 ? -[1, 0.5, 0][i] : [0, 0.5, 1][i - 3]; e[v] = j < 3 ? -[1, 0.5, 0][j] : [0, 0.5, 1][j - 3];
        e = E.norm(e); q[ax] = s * dims[ax] + e[ax] * r; q[u] = cu * dims[u] + e[u] * r; q[v] = cv * dims[v] + e[v] * r; pos.push(q[0], q[1], q[2]); nor.push(e[0], e[1], e[2]);
        if (i < n && j < n) { var k = base + i * (n + 1) + j; if (s > 0) idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); else idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); }
      }
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  function cylinder(r, l, c) { return mesh(new T.CylinderGeometry(r, r, l, r > 0.1 ? 48 : 18, 1), c); }
  function mesh(g, c) { var m = new T.Mesh(g, material(c)); m.castShadow = c !== 'wall' && c !== 'mat'; m.receiveShadow = c !== 'wall'; return m; }
  /** A wheel or a weight, standing across (its axle goes left and right). */
  function wheel(g) {
    var o = new T.Group(), add = function (m, x) { m.rotation.z = Math.PI / 2; m.position.x = x || 0; o.add(m); return m; }, k, m, t = Math.min(0.02, g.r * 0.16);
    m = mesh(new T.TorusGeometry(g.r - t, t, 10, 56), g.spokes ? 'dark' : g.c); m.rotation.y = Math.PI / 2; m.scale.z = Math.max(1, g.w / t / 2); o.add(m);
    add(cylinder(g.r - t, g.w * (g.spokes ? 0.35 : 0.8), g.spokes ? 'plate' : g.c)); add(cylinder(g.r * 0.3, g.w * 1.1, 'steel')); add(cylinder(g.r * 0.12, g.w * 1.5, 'dark'));
    if (g.spokes) for (k = 0; k < 5; k++) { m = mesh(roundBox(g.w * 0.55, g.r * 1.5, g.r * 0.1), 'blue'); m.rotation.x = k * Math.PI / 5; if (k % 5 === 0 || g.spokes) o.add(m); }
    return o;
  }
  /** The weights of a machine: a frame with two poles, 12 weights, and the first ones go up with the movement. */
  function tower(g) {
    var o = new T.Group(), up = new T.Group(), n = 12, sel = 5, i, m, y0 = 0.09, d = 0.037, put = function (x, y, z, w, h, l, c, to, r) { m = mesh(roundBox(w, h, l, r), c); m.position.set(x, y, z); (to || o).add(m); };
    put(0, 0.03, 0, 0.42, 0.06, 0.24, 'frame'); put(0, g.h, 0, 0.42, 0.07, 0.12, 'frame'); [-1, 1].forEach(function (x) { put(x * 0.185, g.h / 2, 0, 0.05, g.h, 0.08, 'frame'); m = cylinder(0.011, g.h - 0.08, 'steel'); m.position.set(x * 0.07, g.h / 2 + 0.02, 0); o.add(m); });
    for (i = 0; i < n; i++) put(0, y0 + i * d + d / 2, 0, 0.27, d - 0.006, 0.13, 'plate', i >= n - sel ? up : o, 0.006);
    put(0.02, y0 + (n - sel) * d + d / 2, 0.07, 0.05, 0.016, 0.03, 'band', up, 0.007); m = cylinder(0.02, 0.06, 'steel'); m.position.y = y0 + n * d + 0.03; up.add(m);
    m = up.line = cylinder(0.005, 1, 'dark'); o.add(m); o.add(up); o.up = up; o.top = y0 + n * d + 0.06; o.rotation.y = (g.turn || 0) * Math.PI / 180; return o;
  }
  /** The belt of the treadmill: thin lines that go back under the feet. */
  function running(g) { var o = new T.Group(), n = Math.floor(g.len / g.gap) + 1, m = mesh(roundBox(g.w, 0.012, g.len + 0.02, 0.005), 'plate'); m.position.y = -0.005; o.add(m); for (var i = 0; i < n; i++) o.add(mesh(new T.PlaneGeometry(g.w * 0.94, 0.014).rotateX(-Math.PI / 2), 'frame')); o.n = n; o.position.y = g.high; o.rotation.x = -Math.atan(g.slope); return o; }
  function makeGear(m) {
    dropGear(V); V.gear = (m.gear || []).map(function (g) {
      var o, k;
      if (g.s === 'box') o = mesh(roundBox(g.size[0], g.size[1], g.size[2], g.r), g.c);
      else if (g.s === 'rod') o = cylinder(g.r, 1, g.c);
      else if (g.s === 'beam') o = mesh(roundBox(g.w, 1, g.w, 0.01), g.c);
      else if (g.s === 'disc') o = wheel(g);
      else if (g.s === 'stack') o = tower(g);
      else if (g.s === 'belt') o = running(g);
      else if (g.s === 'grip') { o = new T.Group(); o.add(cylinder(0.019, 0.135, 'dark')); }
      else if (g.s === 'bell') { o = new T.Group(); o.add(cylinder(0.015, 0.2, 'steel')); [-1, 1].forEach(function (z) { [[0.052, 0.062, 0.105, 'dark'], [0.054, 0.012, 0.105, 'blue'], [0.044, 0.078, 0.105, 'plate']].forEach(function (x) { k = cylinder(x[0], x[1], x[3]); k.position.y = z * x[2]; o.add(k); }); }); }
      else if (g.s === 'steps') { o = new T.Group(); for (k = 0; k < 5; k++) o.add(mesh(roundBox(g.size[0], g.size[1], g.size[2]), 'plate')); }
      V.stage.add(o); return { g: g, o: o };
    });
  }
  function dropGear(v) { (v.gear || []).forEach(function (x) { v.stage.remove(x.o); x.o.traverse(function (c) { if (c.geometry) c.geometry.dispose(); }); }); v.gear = []; }
  /** Where a point of the data is now. */
  function point(p, b, right) {
    if (Array.isArray(p)) return right ? [-p[0], p[1], p[2]] : p;
    if (p === 'handL' || p === 'handR') return E.gripAt(B, b, p.slice(-1));
    if (p === 'hands') return E.mix(E.gripAt(B, b, 'L'), E.gripAt(B, b, 'R'), 0.5);
    if (p === 'feet') return E.mix(b.p[B.id['foot.L']], b.p[B.id['foot.R']], 0.5);
    if (p === 'knees') return E.mix(b.p[B.id['lowerleg01.L']], b.p[B.id['lowerleg01.R']], 0.5);
    if (p === 'hips') return E.mix(b.p[B.id['upperleg01.L']], b.p[B.id['upperleg01.R']], 0.5);
    if (p.pt) return b.pts ? b.pts[p.pt] : [0, 0, 0];
    if (p.b) { var i = B.id[p.b]; return E.add(b.p[i], E.rot(b.q[i], p.o)); }
    var o = p.o, q = E.add(point(p.of, b, right), right ? [-o[0], o[1], o[2]] : o); if (p.y != null) q[1] = p.y; return q;
  }
  function swapSide(p, right) { return !right ? p : typeof p === 'string' ? p.replace(/(L|R)$/, function (s) { return s === 'L' ? 'R' : 'L'; }) : p; }
  function moveGear(b, right, u) {
    V.gear.forEach(function (x) {
      var g = x.g, o = x.o, f = right && g.flip, a, c, d;
      if (g.s === 'box') { a = point(g.at, b, f); o.position.set(a[0], a[1], a[2]); if (g.with) o.quaternion.fromArray(b.q[B.id[g.with]]); else o.rotation.x = (g.tip || 0) * Math.PI / 180; }
      else if (g.s === 'disc') { a = point(g.at, b, f); o.position.set(a[0], a[1], a[2]); if (g.turn) o.rotation.y = g.turn * Math.PI / 180; if (g.spin) o.rotation.x = g.spin * u * 2 * Math.PI; }
      else if (g.s === 'stack') {
        o.position.set(f ? -g.at[0] : g.at[0], 0, g.at[2]); var y = o.top + g.lift * u; o.up.position.y = g.lift * u; o.up.line.position.y = (y + g.h) / 2; o.up.line.scale.y = Math.max(0.01, g.h - y);
      } else if (g.s === 'belt') { for (var i = 0; i < o.n; i++) { var z = g.len / 2 - ((i + u * g.k) * g.gap) % g.len; o.children[i + 1].position.set(0, 0.0022, z); } }
      else if (g.s === 'rod' || g.s === 'beam') {
        a = point(swapSide(g.a, f), b, f); c = point(swapSide(g.b, f), b, f); d = E.sub(c, a); var l = E.len(d); a = E.mix(a, c, 0.5); o.position.set(a[0], a[1], a[2]); o.scale.set(1, Math.max(0.001, l), 1);
        o.quaternion.fromArray(E.aim([0, 1, 0], E.norm(d)));
      } else if (g.s === 'steps') V.move.steps(u).forEach(function (s, i) { var k = o.children[i]; k.position.set(0, s[0] - g.size[1] / 2, s[1] + 0.06); k.visible = s[0] > 0.02 && s[1] < 0.42; });
      else if (g.at) { a = point(g.at, b); o.position.set(a[0], a[1], a[2]); o.quaternion.fromArray(b.q[B.id.spine01]); }
      else { var s = swapSide(g.hand, f); a = E.gripAt(B, b, s); o.position.set(a[0], a[1], a[2]); o.quaternion.fromArray(E.mul(b.q[B.id['wrist.' + s]], E.aim([0, 1, 0], B.side[s].across))); }
    });
  }

  // ---- A soft shadow on the floor: one light spot under each part of the body ----
  var SPOTS = [['foot.L', 0.2, 1, [0, 0, 0.05]], ['foot.R', 0.2, 1, [0, 0, 0.05]], ['lowerleg01.L', 0.24, 0.7], ['lowerleg01.R', 0.24, 0.7], ['root', 0.42, 1], ['spine02', 0.42, 1], ['spine01', 0.42, 0.9], ['head', 0.28, 0.8], ['lowerarm01.L', 0.2, 0.5], ['lowerarm01.R', 0.2, 0.5], ['wrist.L', 0.2, 0.7], ['wrist.R', 0.2, 0.7]];
  function shadows() {
    var c = document.createElement('canvas'), x, g, tex; c.width = c.height = 64; x = c.getContext('2d'); g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    [[0, 1], [0.4, 0.62], [0.75, 0.16], [1, 0]].forEach(function (s) { g.addColorStop(s[0], 'rgba(24,46,104,' + s[1] + ')'); }); x.fillStyle = g; x.fillRect(0, 0, 64, 64); tex = V.tex = new T.CanvasTexture(c);
    var geo = V.spotGeo = new T.PlaneGeometry(1, 1);
    V.spots = SPOTS.map(function (s, i) { var m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = -10 + i * 0.1; V.stage.add(m); return m; });
  }
  function moveShadows(b) { SPOTS.forEach(function (s, i) { var p = b.p[B.id[s[0]]], h = Math.max(0, p[1] - 0.08), m = V.spots[i], k = s[1] * 2 * (1 + h * 0.55); m.position.set(p[0], 0.014 + i * 0.0004, p[2] + (s[3] ? s[3][2] : 0)); m.scale.set(k, k, 1); m.material.opacity = 0.3 * s[2] / (1 + h * h * 9); }); }

  // ---- The camera: the whole person fits, for the whole movement ----
  var fits = {};
  function frameOf(id, right) {
    if (id === 'stand') { var st = E.place(B, M.neutral).p.slice(); st.push([0, 1.78, 0], [0, 0, 0.18], [0, 0, -0.08]); return st; }
    var key = id + (right ? 1 : 0); if (fits[key]) return fits[key];
    var m = M.ALL[id], pts = [], ex = function (b) { b.p.forEach(function (p) { pts.push(p); }); pts.push(E.add(b.p[B.id.head], E.rot(b.q[B.id.head], [0, 0.18, 0]))); ['L', 'R'].forEach(function (s) { pts.push(E.gripAt(B, b, s)); pts.push(E.add(b.p[B.id['foot.' + s]], E.rot(b.q[B.id['foot.' + s]], [0, -0.09, 0.2]))); }); };
    for (var i = 0; i <= 8; i++) { ex(M.body(B, id, Math.min(0.9999, i / 8), right)); if (m.alt) ex(M.body(B, id, i / 8, !right)); }
    (m.gear || []).forEach(function (g) { if (g.s === 'stack') [0, g.h + 0.03].forEach(function (y) { pts.push([right && g.flip ? -g.at[0] : g.at[0], y, g.at[2]]); }); if (g.s === 'box' && g.c === 'blue' && Array.isArray(g.at)) [-1, 1].forEach(function (y) { [-1, 1].forEach(function (z) { var a = (g.tip || 0) * Math.PI / 180, h = y * g.size[1] / 2, d = z * g.size[2] / 2; pts.push([0, g.at[1] + h * Math.cos(a) - d * Math.sin(a), g.at[2] + h * Math.sin(a) + d * Math.cos(a)]); }); }); });
    (m.fit || []).forEach(function (p) { pts.push(p); });
    (m.gear || []).forEach(function (g) { if (g.s === 'beam' && Array.isArray(g.a) && Array.isArray(g.b) && g.a[1] < 0.04 && g.b[1] < 0.04) [g.a, g.b].forEach(function (p) { pts.push([right && g.flip ? -p[0] : p[0], 0, p[2]]); }); });
    if (!m.high) pts.push([0, 0.03, M.body(B, id, 0, right).hips[2]]);
    return fits[key] = pts;
  }
  function look(id, right, yaw, pitch) {
    var pts = frameOf(id, right), a = yaw * Math.PI / 180, e = pitch * Math.PI / 180, back = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], r = [Math.cos(a), 0, -Math.sin(a)], u = E.cross(back, r), asp = V.w / V.h, ty = Math.tan(FOV * Math.PI / 360), tx = ty * asp, pad = 0.1;
    var P = pts.map(function (p) { return [E.dot(p, r), E.dot(p, u), E.dot(p, back)]; }), mm = function (k, f) { return Math.max.apply(null, P.map(function (p) { return f * p[k]; })) * f; }, c = [(mm(0, 1) + mm(0, -1)) / 2, (mm(1, 1) + mm(1, -1)) / 2], d = 0;
    P.forEach(function (p) { d = Math.max(d, (Math.abs(p[0] - c[0]) + pad) / tx + p[2], (Math.abs(p[1] - c[1]) + pad) / ty + p[2]); });
    return { at: E.add(E.add([0, 0, 0], r, c[0]), u, c[1]), back: back, d: d };
  }
  function yawOf(id, right) { if (id === 'stand') return 24; var m = M.ALL[id], y = m.yaw == null ? YAW[m.view] : m.yaw; return right && m.sides ? -y : y; }
  function pitchOf(id) { if (id === 'stand') return 7; var m = M.ALL[id]; return m.high ? 48 : m.pitch || (m.view === 'front' ? 6 : 9); }

  // ---- One view on the page ----
  /** Put the person in this box. source() says what to show: { id, s } for EasyMoves.at, and still: true when nothing moves. */
  function mount(box, source) {
    if (V) { V.source = source; if (V.box !== box) { V.sizes.disconnect(); V.box = box; box.appendChild(V.r.domElement); V.sizes.observe(box); size(); V.ready = null; } return V; }
    V = { box: box, source: source, mats: {}, turn: 0, w: 1, h: 1, dirty: true };
    var r = V.r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }), c = r.domElement;
    r.toneMapping = T.NoToneMapping; r.sortObjects = false; r.setClearColor(0, 0); c.setAttribute('aria-hidden', 'true'); c.dataset.live = '1'; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab'; box.appendChild(c);
    V.scene = new T.Scene(); V.stage = new T.Group(); V.scene.add(V.stage); V.cam = new T.PerspectiveCamera(FOV, 1, 0.1, 30);
    V.scene.add(new T.HemisphereLight('#ffffff', '#8b9dc4', 1.45)); V.sun = new T.DirectionalLight('#fff6ea', 2.15); V.fill = new T.DirectionalLight('#cfe0ff', 0.55); V.scene.add(V.sun, V.sun.target, V.fill, V.fill.target);
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; var sh = V.sun.shadow; V.sun.castShadow = true; sh.mapSize.set(1024, 1024); sh.camera.left = sh.camera.bottom = -1.5; sh.camera.right = sh.camera.top = 1.5; sh.camera.near = 0.5; sh.camera.far = 8; sh.bias = -0.0008; sh.normalBias = 0.035; sh.radius = 5;
    V.floor = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ color: '#16264f', opacity: 0.2 })); V.floor.rotation.x = -Math.PI / 2; V.floor.receiveShadow = true; V.floor.renderOrder = -20; V.stage.add(V.floor);
    c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (V === me && V.lost) V.lost(); }); // not the late message of a picture we closed
    drag(c); V.sizes = new ResizeObserver(size); V.sizes.observe(box); size();
    // Small steps with a break between them, so the page still answers a tap on a slow phone.
    var me = V, on = function (f) { return function () { if (V === me) return f(); }; }, rest = function () { return new Promise(function (ok) { setTimeout(ok, 16); }); };
    rest().then(on(function () { if (V.p) return; V.p = person(); V.stage.add(V.p.root, V.p.mesh); })).then(rest).then(on(function () {
      if (!V.spots) shadows(); var s = V.source(); if (s && M.ALL[s.id]) { V.move = M.ALL[s.id]; makeGear(V.move); V.id = s.id; V.fade = 1; } return V.busy = V.r.compileAsync(V.scene, V.cam);
    })).then(rest).then(on(function () { V.busy = null; if (!V.byHand) V.next = requestAnimationFrame(frame); })).catch(on(function () { if (V.lost) V.lost(); }));
    return V;
  }
  function size() { if (!V) return; var w = V.box.clientWidth, h = V.box.clientHeight; if (!w || !h) return; V.w = w; V.h = h; V.r.setPixelRatio(Math.min(V.slow ? 1.5 : 2, window.devicePixelRatio || 1)); V.r.setSize(w, h, false); V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); V.dirty = true; }
  /** Turn the person with one finger. Up and down still scrolls the page. */
  function drag(c) {
    var x0 = null, t0 = 0; c.addEventListener('pointerdown', function (e) { x0 = e.clientX; t0 = V.turn; V.held = true; try { c.setPointerCapture(e.pointerId); } catch (x) {} });
    c.addEventListener('pointermove', function (e) { if (x0 == null) return; V.turn = t0 - (e.clientX - x0) * 0.75; V.dirty = true; });
    var up = function () { x0 = null; if (V) { V.held = false; V.let = performance.now(); V.turn = ((V.turn + 180) % 360 + 360) % 360 - 180; } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  function unmount() {
    if (!V) return; var v = V; cancelAnimationFrame(v.next); v.sizes.disconnect(); v.r.domElement.remove(); V = null;
    var free = function () {
      dropGear(v);
      if (v.p) { v.p.mesh.geometry.dispose(); v.p.mesh.material.dispose(); v.p.mesh.skeleton.dispose(); }
      v.floor.geometry.dispose(); v.floor.material.dispose(); if (v.sun.shadow.map) v.sun.shadow.map.dispose();
      if (v.spots) { v.spots.forEach(function (m) { m.material.dispose(); }); v.spotGeo.dispose(); v.tex.dispose(); }
      for (var k in v.mats) v.mats[k].dispose();
      v.r.dispose(); v.r.forceContextLoss();
    };
    if (v.busy) v.busy.then(free, free); else free(); // three.js still looks at the materials while it prepares them
  }
  function frame(now) {
    if (!V) return; V.next = requestAnimationFrame(frame);
    // As smooth as the phone can: every picture of the screen, up to 60 in a second. A slow phone gets every second one.
    if (document.hidden || now - (V.last || 0) < (V.slow ? 30 : 15)) return;
    var dt = Math.min(100, now - (V.last || now)); V.last = now; if (dt < 100) { V.pace = (V.pace || 17) * 0.96 + dt * 0.04; if (V.pace > 27 && !V.slow) { V.slow = true; V.r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)); V.r.setSize(V.w, V.h, false); } }
    var src = V.source(); if (!src || !M.ALL[src.id]) return;
    if (V.turn && !V.held && now - V.let > 900) { V.turn *= Math.exp(-dt / 420); if (Math.abs(V.turn) < 0.3) V.turn = 0; V.dirty = true; }
    if (src.still && !V.dirty && !V.from && V.ready && V.id === src.id && V.key === key(src)) return;
    draw(src, now);
  }
  function key(src) { return src.id + ' ' + src.s.mode + ' ' + Math.round(src.s.ms); }
  /** The bones for this moment, with a soft change from the position before. */
  function draw(src, now) {
    var a = M.at(src.id, src.s), id = src.id, right = !!a.right, kind = id + (a.stand ? ' stand' : ' ' + (src.s.slow ? 1 : 0) + (src.s.from ? src.s.from.ms : '') + (src.s.mode === 'show' ? 'show' : src.s.mode === 'rest' ? 'ready' : src.s.mode)) + (M.ALL[id].alt ? '' : right), b, k;
    var rest = !!a.stand;
    if (V.id !== id) { V.move = M.ALL[id]; makeGear(V.move); V.id = id; V.fade = V.shown ? 0 : 1; }
    // The equipment goes away while the person stands and rests.
    var want = rest ? 0 : 1, gone = V.fade; V.fade = want ? Math.min(1, V.fade + (now - (V.drew || now)) / 450) : Math.max(0, V.fade - (now - (V.drew || now)) / 300); V.drew = now; if (V.fade !== gone || V.fade < 1) V.gear.forEach(function (x) { x.o.visible = V.fade > 0; }); for (k in V.mats) { V.mats[k].transparent = k === 'wall' || V.fade < 1; V.mats[k].opacity = (k === 'wall' ? 0.62 : 1) * V.fade; }
    V.key = key(src);
    b = rest ? E.place(B, src.still ? M.neutral : M.alive(M.neutral, now, 1.2)) : M.body(B, id, a.u, right, src.still ? 0 : now);
    if (V.kind !== kind) { if (V.shown) { V.from = V.shown; V.fromAt = now; } V.kind = kind; }
    if (V.from) { k = (now - V.fromAt) / BLEND; if (k >= 1) V.from = null; else { var pts = b.pts, q = E.between(B, V.from, b, k * k * (3 - 2 * k)); q.pts = pts; b = ground(q); } }
    if (V.lit !== id) light(id);
    k = rest ? 0.12 : M.ALL[id].loop ? 0.55 : a.over ? 0.2 : Math.max(0.15, a.u); V.uni.effort.value += (k - V.uni.effort.value) * Math.min(1, (now - (V.glow || now)) / 180); V.glow = now;
    V.shown = b; V.dirty = false; pose(b, now, src); moveGear(b, right, a.u); moveShadows(b);
    camera(rest ? 'stand' : id, rest ? false : right, now); V.r.render(V.scene, V.cam); V.dirty = V.dirty || V.fade !== want;
    if (!V.ready) { V.ready = true; if (V.seen) V.seen(); }
  }
  /** In the change from one position to another nothing goes under the floor. */
  function ground(b) { var low = Math.min(b.p[B.id['foot.L']][1] - 0.08, b.p[B.id['foot.R']][1] - 0.08, b.p[B.id['wrist.L']][1] - 0.03, b.p[B.id['wrist.R']][1] - 0.03, b.p[B.id['lowerleg01.L']][1] - 0.05, b.p[B.id['lowerleg01.R']][1] - 0.05); if (low < 0) b.p.forEach(function (p) { p[1] -= low; }); return b; }
  function pose(b, now, src) {
    var air = 1 + 0.011 * Math.sin((src.still ? V.breath || 0 : V.breath = now) / 1000 * 2 * Math.PI / 4.2);
    V.p.bones.forEach(function (x, i) { x.position.set(b.p[i][0], b.p[i][1], b.p[i][2]); x.quaternion.set(b.q[i][0], b.q[i][1], b.q[i][2], b.q[i][3]); });
    [['spine01', 1], ['spine02', 1], ['spine03', 0.5]].forEach(function (s) { var k = 1 + (air - 1) * s[1]; V.p.bones[B.id[s[0]]].scale.set(k, 1, 1 + (k - 1) * 2); });
    V.p.root.updateMatrixWorld(true);
  }
  function camera(id, right, now) {
    var c = look(id, right, yawOf(id, right) + V.turn, pitchOf(id)), o = V.camAt, k;
    if (V.camFor !== id + right) { V.camFor = id + right; V.camFrom = o; V.camSince = now; }
    if (V.camFrom) { k = (now - V.camSince) / BLEND; if (k >= 1) V.camFrom = null; else { k = k * k * (3 - 2 * k); c = { at: E.mix(V.camFrom.at, c.at, k), back: E.norm(E.mix(V.camFrom.back, c.back, k)), d: V.camFrom.d + (c.d - V.camFrom.d) * k }; } V.dirty = true; }
    V.camAt = c; var p = E.add(c.at, c.back, c.d); V.cam.position.set(p[0], p[1], p[2]); V.cam.lookAt(c.at[0], c.at[1], c.at[2]);
    var r = E.norm(E.cross([0, 1, 0], c.back)), l = E.add(E.add(E.add(c.at, c.back, 1.7), r, -1.5), [0, 1, 0], 4); V.sun.position.set(l[0], l[1], l[2]); V.sun.target.position.set(c.at[0], c.at[1], c.at[2]);
    var f = E.add(E.add(E.add(c.at, c.back, 1.5), r, 3), [0, 1, 0], 0.8); V.fill.position.set(f[0], f[1], f[2]); V.fill.target.position.set(c.at[0], c.at[1], c.at[2]);
  }
  /** For the test page: one position, at once. */
  function still(id, u, right, turn) {
    if (!V.p) { V.p = person(); V.stage.add(V.p.root, V.p.mesh); }
    if (!V.spots) shadows();
    var b = u == null ? E.place(B, M.neutral) : M.body(B, id, Math.min(0.99999, u), right); cancelAnimationFrame(V.next); V.byHand = true; if (V.id !== id) { V.move = M.ALL[id]; makeGear(V.move); V.id = id; } if (V.lit !== id) light(id); V.uni.effort.value = u || 0; V.turn = turn || 0; V.camAt = V.camFrom = null; V.camFor = id + right;
    pose(b, 0, { still: true }); moveGear(b, right, u || 0); moveShadows(b); camera(id, right, 0); V.r.render(V.scene, V.cam); return b.miss;
  }
  return { load: load, can: can, mount: mount, unmount: unmount, still: still, get view() { return V; }, get body() { return B; } };
})();
