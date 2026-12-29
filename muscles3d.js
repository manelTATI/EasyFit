/*
 * The 3D muscle body on the Me page: turn it with one finger, tap a muscle. It loads only when that page opens.
 * The shape is made from BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 Japan.
 * plus.js says how tired each muscle is; this file only draws it.
 */
globalThis.EasyMuscles = (function () {
  'use strict';
  var T = null, FILE = null, loading = null, V = null, FOV = 20;
  // The groups of the model, and the name of the muscle in the app. The others stay plain.
  var PART = { chest: 'chest', frontdelt: 'shoulders', sidedelt: 'shoulders', reardelt: 'shoulders', biceps: 'biceps', triceps: 'triceps', abs: 'abs', obliques: 'abs', traps: 'upperback', upperback: 'upperback', lats: 'lats', lowerback: 'lowerback', glutes: 'glutes', abductors: 'glutes', quads: 'quads', hamstrings: 'hamstrings', calves: 'calves' };
  // Rested, recovering, tired. The page also says it in words.
  var STEPS = [[0, 'AFC4F8'], [0.14, 'BCCBF2'], [0.3, 'FFD366'], [0.5, 'FF9A2E'], [0.75, 'EE4B2B'], [1, 'DB3B1D']], PLAIN = 'DCD7D0', BONE = 'F1ECE2', PICK = '2456E6';

  function load() {
    if (loading) return loading;
    loading = Promise.all([import('./vendor/three-easyfit.js'), fetch('vendor/body.bin').then(function (r) { if (!r.ok) throw Error('body'); return r.arrayBuffer(); })]).then(function (l) { T = l[0]; FILE = l[1]; });
    loading.catch(function () { loading = null; });
    return loading;
  }
  function body() {
    var n = new DataView(FILE).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(FILE, 4, n))), o = 4 + n, root = new T.Group();
    var parts = h.parts.map(function (p) {
      var q = new Int16Array(FILE.slice(o + p.pos, o + p.pos + p.nv * 6)), pos = new Float32Array(p.nv * 3), i;
      for (i = 0; i < pos.length; i++) pos[i] = q[i] / h.scale;
      var g = new T.BufferGeometry(), idx = new Uint16Array(FILE.slice(o + p.idx, o + p.idx + p.ni * 2)), col = new T.BufferAttribute(new Float32Array(p.nv * 3), 3);
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute('color', col); g.computeVertexNormals();
      var m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide })); m.frustumCulled = false; root.add(m);
      return { mesh: m, pos: pos, idx: idx, col: col, name: [].map.call(new Uint8Array(FILE, o + p.grp, p.nv), function (k) { return h.groups[k]; }), ao: new Uint8Array(FILE, o + p.ao, p.nv) };
    });
    return { root: root, parts: parts, top: h.top };
  }
  function mixed(k) {
    for (var i = 1; i < STEPS.length; i++) if (k <= STEPS[i][0]) { var a = STEPS[i - 1], b = STEPS[i]; return new T.Color('#' + a[1]).lerp(new T.Color('#' + b[1]), (k - a[0]) / (b[0] - a[0])); }
    return new T.Color('#' + STEPS[STEPS.length - 1][1]);
  }
  /** levels: { quads: 0 to 1 }, how tired. pick: the muscle that was tapped. */
  function paint(b, levels, pick) {
    var color = {}, plain = new T.Color('#' + PLAIN), bone = new T.Color('#' + BONE);
    Object.keys(PART).forEach(function (g) { var m = PART[g], c = mixed(Math.max(0, Math.min(1, levels[m] || 0))); color[g] = pick === m ? new T.Color('#' + PICK) : c; });
    b.parts.forEach(function (p) {
      var a = p.col.array;
      for (var i = 0; i < p.name.length; i++) { var c = color[p.name[i]] || (p.name[i] === 'bone' ? bone : plain), k = 0.45 + 0.55 * p.ao[i] / 255; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
      p.col.needsUpdate = true;
    });
  }
  function stage(canvas, w, h, ratio) {
    var r = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: !!ratio }), s = new T.Scene(), c = new T.PerspectiveCamera(FOV, w / h, 0.1, 30), sun = new T.DirectionalLight('#ffffff', 2.1), back = new T.DirectionalLight('#9DB8FF', 1.1);
    r.toneMapping = T.NoToneMapping; r.setClearColor(0, 0); r.setPixelRatio(ratio || Math.min(2, window.devicePixelRatio || 1)); r.setSize(w, h, false);
    s.add(new T.HemisphereLight('#ffffff', '#8FA2C8', 1.5), sun, back);
    return { r: r, scene: s, cam: c, lights: [[sun, -1.6, 2.6, 3], [back, 2.4, 1.6, -2.4]] };
  }
  function aim(v, w, h, yaw, zoom) {
    var top = v.b.top, mid = top / 2 - 0.005, tall = Math.max(top * 1.07, top * 0.62 / (w / h)), d = tall / 2 / Math.tan(FOV * Math.PI / 360) / (zoom || 1), a = yaw * Math.PI / 180;
    v.cam.aspect = w / h; v.cam.position.set(Math.sin(a) * d, mid + 0.12, Math.cos(a) * d); v.cam.lookAt(0, mid, 0);
    v.lights.forEach(function (l) { l[0].position.set(l[1] * Math.cos(a) + l[3] * Math.sin(a), l[2], l[3] * Math.cos(a) - l[1] * Math.sin(a)); }); // the light comes with the camera
    v.cam.updateProjectionMatrix(); v.cam.updateMatrixWorld(true);
  }
  /** Which muscle is under this point of the picture? */
  function hit(x, y) {
    var e = V.cam.matrixWorldInverse.elements, f = V.cam.projectionMatrix.elements, best = 1e9, found = '', w = V.w, h = V.h;
    V.b.parts.forEach(function (p) {
      var n = p.pos.length / 3, sx = new Float32Array(n), sy = new Float32Array(n), sz = new Float32Array(n), i;
      for (i = 0; i < n; i++) { var a = p.pos[i * 3], b = p.pos[i * 3 + 1], c = p.pos[i * 3 + 2], vx = e[0] * a + e[4] * b + e[8] * c + e[12], vy = e[1] * a + e[5] * b + e[9] * c + e[13], vz = -(e[2] * a + e[6] * b + e[10] * c + e[14]); sx[i] = (vx * f[0] / vz + 1) * w / 2; sy[i] = (1 - vy * f[5] / vz) * h / 2; sz[i] = vz; }
      for (i = 0; i < p.idx.length; i += 3) {
        var q = p.idx[i], r = p.idx[i + 1], s = p.idx[i + 2], d1 = (sx[r] - sx[q]) * (y - sy[q]) - (sy[r] - sy[q]) * (x - sx[q]), d2 = (sx[s] - sx[r]) * (y - sy[r]) - (sy[s] - sy[r]) * (x - sx[r]), d3 = (sx[q] - sx[s]) * (y - sy[s]) - (sy[q] - sy[s]) * (x - sx[s]);
        if ((d1 >= 0 && d2 >= 0 && d3 >= 0 || d1 <= 0 && d2 <= 0 && d3 <= 0) && sz[q] < best) { best = sz[q]; found = p.name[q]; }
      }
    });
    return PART[found] || '';
  }
  /** Put the body in this box. source(): { levels, pick }. onPick(muscle or '') answers a tap. */
  function mount(box, source, onPick) {
    if (V) { V.source = source; V.onPick = onPick; if (V.box !== box) { V.sizes.disconnect(); V.box = box; box.appendChild(V.canvas); V.sizes.observe(box); size(); } update(); return V; }
    var c = document.createElement('canvas'); c.dataset.live = '1'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:pan-y;cursor:grab'; box.appendChild(c);
    var s = stage(c, box.clientWidth || 300, box.clientHeight || 300);
    V = { box: box, canvas: c, r: s.r, scene: s.scene, cam: s.cam, lights: s.lights, source: source, onPick: onPick, yaw: 0, to: null, speed: 0, w: 1, h: 1, dirty: true };
    c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (V && V.canvas === c && V.lost) V.lost(); });
    V.b = body(); V.scene.add(V.b.root); drag(c); V.sizes = new ResizeObserver(size); V.sizes.observe(box); size(); update(); V.next = requestAnimationFrame(frame);
    return V;
  }
  function size() { if (!V) return; var w = V.box.clientWidth, h = V.box.clientHeight; if (!w || !h) return; V.w = w; V.h = h; V.r.setSize(w, h, false); V.dirty = true; }
  function update() { var s = V.source(), key = JSON.stringify(s); if (V.key === key) return; V.key = key; paint(V.b, s.levels || {}, s.pick); V.dirty = true; }
  function drag(c) {
    var x0 = null, y0, last, moved;
    c.addEventListener('pointerdown', function (e) { x0 = last = e.clientX; y0 = e.clientY; moved = false; V.speed = 0; V.to = null; try { c.setPointerCapture(e.pointerId); } catch (x) {} });
    c.addEventListener('pointermove', function (e) { if (x0 == null) return; if (Math.abs(e.clientX - x0) > 6 || Math.abs(e.clientY - y0) > 6) moved = true; if (!moved) return; V.speed = (last - e.clientX) * 0.6; V.yaw += V.speed; last = e.clientX; V.dirty = true; });
    c.addEventListener('pointerup', function (e) { if (x0 == null) return; x0 = null; if (moved) return; var r = c.getBoundingClientRect(); V.speed = 0; if (V.onPick) V.onPick(hit((e.clientX - r.left) / r.width * V.w, (e.clientY - r.top) / r.height * V.h)); });
    c.addEventListener('pointercancel', function () { x0 = null; });
  }
  /** Turn to the front or the back. */
  function turn(yaw) { if (!V) return; V.speed = 0; V.yaw = ((V.yaw % 360) + 540) % 360 - 180; V.to = yaw; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { V.yaw = yaw; V.to = null; } V.dirty = true; }
  function facing() { return V ? Math.cos((V.to == null ? V.yaw : V.to) * Math.PI / 180) >= 0 ? 'front' : 'back' : 'front'; }
  function frame() {
    if (!V) return; V.next = requestAnimationFrame(frame); if (document.hidden) return;
    if (V.to != null) { var d = V.to - V.yaw; if (Math.abs(d) < 0.4) { V.yaw = V.to; V.to = null; } else V.yaw += d * 0.14; V.dirty = true; }
    else if (Math.abs(V.speed) > 0.05) { V.speed *= 0.93; V.yaw += V.speed; V.dirty = true; }
    if (!V.dirty) return; V.dirty = false; aim(V, V.w, V.h, V.yaw); V.r.render(V.scene, V.cam);
    if (!V.ready) { V.ready = true; if (V.seen) V.seen(); }
  }
  function unmount() { if (!V) return; var v = V; V = null; cancelAnimationFrame(v.next); v.sizes.disconnect(); v.canvas.remove(); drop(v); }
  function drop(v) { v.b.parts.forEach(function (p) { p.mesh.geometry.dispose(); p.mesh.material.dispose(); }); v.r.dispose(); v.r.forceContextLoss(); }
  /** One picture of the body, for the card people can share. */
  function picture(levels, w, h, yaw) {
    var c = document.createElement('canvas'), s = stage(c, w, h, 1), v = { r: s.r, scene: s.scene, cam: s.cam, lights: s.lights, b: body() }, out = document.createElement('canvas');
    v.scene.add(v.b.root); paint(v.b, levels, ''); aim(v, w, h, yaw || 0); v.r.render(v.scene, v.cam); out.width = w; out.height = h; out.getContext('2d').drawImage(c, 0, 0); drop(v); return out;
  }
  return { load: load, mount: mount, unmount: unmount, turn: turn, facing: facing, picture: picture, hit: hit, PART: PART, get view() { return V; } };
})();
