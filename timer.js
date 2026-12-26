/*
 * EasyFit's one clock. The timer, the ring, the 3D person and what is saved all come from here.
 * Nothing is counted: every timer keeps the moment it started, in milliseconds, and each function gets "now" (n) as a number.
 * It has no page code, so tests/timer.test.mjs can run it with any time.
 *
 * w: the workout in progress. w.tm: the timer that runs now, or null.
 *   { k: 'ready' | 'set' | 'rest', at: start, len: how long it should take (0: it counts up), p: the moment of Pause (0: it runs), away: 1 when EasyFit paused it }
 * item.tm: a set that waits, because the person looks at another exercise. item.ms: how long the finished sets of this exercise took.
 * w.clk: the total time { at: first set, off: what does not count, hold: the moment it stood still, or 0 }. w.seen: the last moment the app was on the screen.
 */
globalThis.EasyTimer = (function () {
  'use strict';
  var READY = 3000, CHANGE = 5000, AWAY_SET = 2 * 60000, AWAY = 5 * 60000, FORGOT = 6 * 3600000, MIN_CARDIO = 30000, MIN_HOLD = 5000, WAIT = 15000;

  // ---- One timer ----
  /** Whole seconds as 0:05, 12:30 or 1:05:20. */
  function fmt(s) {
    s = Math.max(0, Math.floor(s));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60, two = function (v) { return (v < 10 ? '0' : '') + v; };
    return (h ? h + ':' + two(m) : m) + ':' + two(x);
  }
  function make(k, at, len) { return { k: k, at: at, len: len || 0, p: 0 }; }
  /** Milliseconds this timer really ran, without the pauses. */
  function ran(t, n) { var ms = Math.max(0, (t.p || n) - t.at); return t.len ? Math.min(ms, t.len) : ms; }
  /** The seconds to show: finished seconds when it counts up; 0:01 is the last number when it counts down. */
  function secs(t, n) { return t.len ? Math.ceil((t.len - ran(t, n)) / 1000) : Math.floor(ran(t, n) / 1000); }
  /** How full the ring is, from 0 to 1. Counting up: one turn a minute. */
  function part(t, n) { return t.len ? 1 - ran(t, n) / t.len : ran(t, n) / 60000 % 1; }

  // ---- The workout ----
  function cur(w) { return w.items[w.i]; }
  function nextRow(it) { for (var k = 0; k < it.rows.length; k++) if (!it.rows[k].d) return k; return -1; }
  function finished(it) { return nextRow(it) < 0; }
  function timed(it) { return !!(it.mins || it.secs); }
  /** How long the next set should take, or 0 for a set of reps. A stretch in a session has one timer for each side. */
  function setLen(w, it) {
    var r = it.rows[Math.max(0, nextRow(it))];
    return it.mins ? it.mins * 60000 : it.secs ? (r && r.reps || it.secs) * (w.kind ? 1 : it.sides || 1) * 1000 : 0;
  }
  /** The total time stands still in a pause and in the get-ready seconds. Call it after each change, with the moment of the change. */
  function sync(w, at) {
    var c = w.clk, still = w.tm && (w.tm.p || w.tm.k === 'ready');
    if (!c) return;
    if (still && !c.hold) c.hold = at;
    else if (!still && c.hold) { c.off += Math.max(0, at - c.hold); c.hold = 0; }
  }
  /** Milliseconds from the first set until now, without pauses and without long times away. */
  function total(w, n) { var c = w.clk; return c ? Math.max(0, (c.end || c.hold || n) - c.at - c.off) : 0; }
  /** Milliseconds the sets of this exercise were running. */
  function exTime(w, n) { var it = cur(w), t = w.tm && w.tm.k === 'set' ? w.tm : it.tm; return (it.ms || 0) + (t ? ran(t, n) : 0); }

  function start(w, n) { w.tm = make('ready', n, READY); sync(w, n); }
  function begin(w, at) { w.tm = make('set', at, setLen(w, cur(w))); if (!w.clk) w.clk = { at: at, off: 0, hold: 0 }; sync(w, at); }
  function cancel(w, n) { w.tm = null; sync(w, n); }
  function pause(w, n) { var t = w.tm; if (!t || t.p) return; if (t.k === 'ready') return cancel(w, n); t.p = n; sync(w, n); }
  function resume(w, n) { var t = w.tm; if (!t || !t.p) return; t.at += n - t.p; t.p = 0; delete t.away; sync(w, n); }
  function add(w, ms) { if (w.tm && w.tm.len) w.tm.len += ms; }
  /** Going to another exercise: a running set is paused and stays with its exercise. A rest goes on. */
  function leave(w, n) {
    var t = w.tm, it = cur(w);
    if (!t || t.k === 'rest') return;
    if (t.k === 'set') { t.p = t.p || n; it.tm = t; }
    w.tm = null; sync(w, n);
  }
  function arrive(w, n) { var it = cur(w); if (!w.tm && it && it.tm) { w.tm = it.tm; delete it.tm; sync(w, n); } }
  function open(w, i, n) { if (i === w.i || !w.items[i]) return; leave(w, n); w.i = i; arrive(w, n); }
  function skipRest(w, n) { w.tm = null; arrive(w, n); sync(w, n); }

  /** Keep what was really done in this set. False: too short to count. */
  function keep(it, r, ms, sides) {
    if (it.mins) { if (ms < MIN_CARDIO) return false; r.s = Math.round(ms / 1000); }
    else if (it.secs) { if (ms < MIN_HOLD) return false; if (r.plan == null) r.plan = r.reps; r.reps = Math.max(1, Math.floor(ms / 1000 / sides)); }
    r.d = true; return true;
  }
  function untick(r) { r.d = false; delete r.s; if (r.plan != null) { r.reps = r.plan; delete r.plan; } }
  function rest(w, at) {
    var it = cur(w);
    w.tm = it.rest && !(finished(it) && w.i === w.items.length - 1) ? make('rest', at, it.rest * 1000) : null;
    if (!w.clk) w.clk = { at: at, off: 0, hold: 0 };
    sync(w, at);
  }
  /** The set is done. False: a hold or cardio that was too short, so nothing is saved. */
  function done(w, n) {
    var it = cur(w), t = w.tm, ms = ran(t, n), at = t.away ? t.p : n;
    if (at < n) w.seen = at;
    it.ms = (it.ms || 0) + ms;
    if (!keep(it, it.rows[nextRow(it)], ms, it.sides || 1)) { w.tm = null; sync(w, n); return false; }
    rest(w, at);
    if (at < n) step(w, n, true); // the rest started when the person left, so it may be over too
    sync(w, n);
    return true;
  }
  /** The round button of set k: done, or not done after all. */
  function mark(w, k, n) {
    var it = cur(w), t = w.tm, run = t && t.k === 'set';
    if (it.rows[k].d) { untick(it.rows[k]); if (t && t.k === 'rest') w.tm = null; sync(w, n); return true; }
    if (run && k === nextRow(it)) return done(w, n);
    it.rows[k].d = true;
    if (run && finished(it)) it.ms = (it.ms || 0) + ran(t, n);
    if (!run || finished(it)) rest(w, n);
    return true;
  }

  // ---- Cardio and stretching sessions ----
  /** On to the next side, the next time or the next stretch. True: the session is over. */
  function forward(w, at, wait) {
    var it = cur(w);
    w.side = 0;
    if (finished(it)) { if (w.i >= w.items.length - 1) { w.tm = null; return true; } w.i++; }
    w.tm = wait ? null : make('ready', at, CHANGE); sync(w, at);
    return false;
  }
  /** This side, or this cardio, is done. True: the session is over. */
  function sideDone(w, n, wait) {
    var it = cur(w), ms = w.tm && w.tm.k === 'set' ? ran(w.tm, n) : 0, r = it.rows[nextRow(it)];
    it.ms = (it.ms || 0) + ms;
    if (w.kind === 'cardio') { keep(it, r, ms, 1); w.tm = null; sync(w, n); return true; }
    it.part = (it.part || 0) + ms;
    if (it.sides === 2 && !w.side) { w.side = 1; w.tm = wait ? null : make('ready', n, CHANGE); sync(w, n); return false; }
    var ok = keep(it, r, it.part, it.sides || 1); it.part = 0;
    w.tm = null;
    return ok ? forward(w, n, wait) : skip(w, n);
  }
  /** Leave the rest of this stretch out. What was done of it is kept. True: the session is over. */
  function skip(w, n) {
    var it = cur(w), k = nextRow(it), run = w.tm && w.tm.k === 'set' ? ran(w.tm, n) : 0;
    it.ms = (it.ms || 0) + run;
    if (k >= 0 && it.secs) keep(it, it.rows[k], (it.part || 0) + run, it.sides || 1);
    it.part = 0; w.side = 0;
    if (w.i >= w.items.length - 1) { w.tm = null; sync(w, n); return true; }
    w.i++; w.tm = make('ready', n, CHANGE); sync(w, n);
    return false;
  }
  function back(w, n) {
    if (w.side) w.side = 0; else if (w.i) w.i--;
    var it = cur(w); it.part = 0; if (finished(it)) untick(it.rows[it.rows.length - 1]);
    w.tm = make('ready', n, CHANGE); sync(w, n);
  }

  // ---- Time goes on ----
  /**
   * Bring the workout to this moment. on: the app is on the screen.
   * Timers with an end go on while the phone is locked, and what comes after them starts at that end.
   * Gives a list of what ended: [{ k: 'ready' | 'set' | 'rest' | 'over', at }].
   */
  function step(w, n, on) {
    var out = [], t, end, seen = Math.min(n, w.seen || n), over;
    while (!w.hurt && (t = w.tm) && t.len && !t.p && n >= t.at + t.len && out.length < 99) {
      end = t.at + t.len; seen = Math.max(seen, end);
      if (t.k === 'ready') begin(w, end);
      else if (t.k === 'rest') skipRest(w, end);
      else if (w.kind) over = sideDone(w, end, n - end > WAIT); // after a long time away the next stretch waits for the person
      else { t.away = 0; done(w, end); }
      out.push({ k: t.k, at: end });
      if (over) { out.push({ k: 'over', at: end }); break; }
    }
    t = w.tm;
    if (on && !over) {
      // A set of reps: nobody knows if it went on. Stop it at the moment the person left, and ask.
      if (t && t.k === 'set' && !t.len && !t.p && n - seen > AWAY_SET) { t.p = Math.max(t.at, seen); t.away = 1; sync(w, t.p); }
      if (!t && w.clk && !w.clk.hold && n - Math.max(seen, w.clk.at) > AWAY) w.clk.off += n - Math.max(seen, w.clk.at);
    }
    w.seen = on ? n : seen;
    return out;
  }
  /** Now, moved back to the last whole second of the timer that runs. All numbers use it, so they change together. */
  function base(w) { return w.tm && !w.tm.p ? w.tm.at : w.clk && !w.clk.hold ? w.clk.at + w.clk.off : 0; }
  function whole(w, n) { var b = base(w); return n < b ? n : b + Math.floor((n - b) / 1000) * 1000; }
  /** Milliseconds until the next number. */
  function wait(w, n) { return 1000 - ((n - base(w)) % 1000 + 1000) % 1000; }
  function forgotten(w, n) { return !w.finish && n - (w.seen || n) > FORGOT; }

  /** The workout is over at this moment. What was done of a cardio exercise or a hold still counts. */
  function close(w, n) {
    w.items.forEach(function (it, i) {
      var t = i === w.i && w.tm && w.tm.k === 'set' ? w.tm : it.tm, k = nextRow(it);
      if (t && k >= 0 && timed(it)) keep(it, it.rows[k], ran(t, n) + (it.part || 0), it.sides || 1);
      delete it.tm; it.part = 0;
    });
    w.tm = null; sync(w, n); w.secs = Math.round(total(w, n) / 1000);
    if (w.clk) w.clk.end = n;
  }
  /** The exercise on the screen goes away (swap, remove, "It hurts"). A cardio exercise or hold keeps what was really done. */
  function drop(w, n) {
    var it = cur(w), t = w.tm && w.tm.k === 'set' ? w.tm : it.tm, k = nextRow(it);
    if (t && k >= 0 && timed(it)) keep(it, it.rows[k], ran(t, n) + (it.part || 0), it.sides || 1);
    delete it.tm; it.part = 0;
    if (w.tm && w.tm.k !== 'rest') w.tm = null;
    sync(w, n);
  }

  /** A workout that a version of EasyFit before December 27, 2026 saved. */
  function upgrade(w, n) {
    if (w.v === 2) return w;
    var t = w.tm, at = t && t.at || w.t0 || n;
    if (t) {
      if (t.k === 'pause') w.tm = { k: t.was === 'ready' ? 'ready' : 'set', at: n - (t.len - t.left), len: t.len, p: n };
      else w.tm = make(t.k === 'run' ? 'set' : t.k, t.at, t.end ? t.end - t.at : 0);
      if (w.tm.k === 'ready') w.tm = null;
    }
    if (w.finish) w.secs = w.t0 && w.t1 ? Math.round((w.t1 - w.t0) / 1000) : 0;
    if (w.t0 && !w.finish && (w.tm || w.items.some(function (i) { return i.rows.some(function (r) { return r.d; }); }))) w.clk = { at: w.t0, off: 0, hold: 0 };
    w.items.forEach(function (i) { if (i.t0 && i.t1 > i.t0) i.ms = i.t1 - i.t0; at = Math.max(at, i.t0 || 0, i.t1 || 0); delete i.t0; delete i.t1; });
    w.seen = Math.min(n, at); delete w.t0; delete w.t1; w.v = 2;
    sync(w, n);
    return w;
  }

  // ---- What the timer says ----
  function setName(it, k) {
    var warm = it.rows[k].w, same = it.rows.filter(function (r) { return !r.w === !warm; });
    return (warm ? 'warm-up ' : 'set ') + (same.indexOf(it.rows[k]) + 1) + (warm ? '' : ' of ' + same.length);
  }
  function up(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  /** { big, line, btns, part } for this moment. nameOf(id): the name of an exercise. */
  function view(w, n, nameOf) {
    var it = cur(w), k = nextRow(it), t = w.tm, r = it.rows[Math.max(0, k)], last = w.i === w.items.length - 1, nx = w.items[w.i + 1], len;
    var what = it.mins ? 'Easy pace' : it.secs ? 'Hold' + (!w.kind && it.rows.length > 1 && k >= 0 ? ', ' + setName(it, k) : '') : k < 0 ? '' : up(setName(it, k));
    n = whole(w, n);
    if (t && t.k === 'ready') return { big: String(secs(t, n)), line: w.side ? 'Now change side' : 'Get ready', btns: ['cancel'], part: part(t, n) };
    if (t && t.k === 'rest') {
      var next = k >= 0 ? setName(it, k).replace(/ of .*/, '') : nx ? nameOf(nx.id).toLowerCase() : '';
      return { big: fmt(secs(t, n)), line: t.p ? 'Paused' : 'Rest' + (next ? ', next: ' + next : ''), btns: [t.p ? 'goOn' : 'pause', 'add30', k < 0 ? 'nextEx' : 'skip'], part: part(t, n) };
    }
    if (t) return { big: fmt(secs(t, n)), line: t.away ? 'You were away. Go on with this set, or is it done?' : t.p ? 'Paused' : what, btns: [t.p ? 'goOn' : 'pause', 'endSet'], part: part(t, n) };
    if (k < 0) return { big: 'Done', line: nx ? 'Next: ' + nameOf(nx.id).toLowerCase() : 'That was the last one', btns: [last ? 'finishWk' : 'nextEx'], part: 1 };
    len = setLen(w, it);
    return { big: len ? fmt(len / 1000) : (r.reps || it.reps) + ' reps', line: what + (!len && r.kg ? ', ' + Math.round(r.kg * 10) / 10 + ' kg' : ''), btns: ['goSet'], part: 1 };
  }

  return {
    READY: READY, CHANGE: CHANGE, AWAY_SET: AWAY_SET, AWAY: AWAY, FORGOT: FORGOT, fmt: fmt, ran: ran, secs: secs, part: part, nextRow: nextRow, setLen: setLen, total: total, exTime: exTime,
    start: start, begin: begin, cancel: cancel, pause: pause, resume: resume, add: add, open: open, leave: leave, arrive: arrive, skipRest: skipRest, done: done, mark: mark, untick: untick,
    sideDone: sideDone, skip: skip, back: back, step: step, whole: whole, wait: wait, forgotten: forgotten, close: close, drop: drop, upgrade: upgrade, view: view
  };
})();
