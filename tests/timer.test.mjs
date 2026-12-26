// The one clock (timer.js), with a made-up time. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';
import '../timer.js';

const P = globalThis.EasyPlan, T = globalThis.EasyTimer, S = 1000, M = 60000, t0 = Date.parse('2026-12-27T18:00:00Z');
const rows = (n, kg, reps) => Array.from({ length: n }, () => ({ kg, reps, w: false, d: false }));
const press = (n = 3) => ({ id: 'leg-press', sets: n, kg: 10, reps: '8-12', rest: 60, rows: rows(n, 10, 8) });
const walk = (mins = 5) => ({ id: 'walk', sets: 1, mins, kg: 0, reps: 'Easy pace', rest: 0, rows: rows(1, 0, 0) });
const plank = (n = 2) => ({ id: 'plank', sets: n, secs: 20, kg: 0, reps: '20 s', rest: 45, rows: rows(n, 0, 20) });
const hug = () => ({ id: 'knee-hug', sets: 1, secs: 20, sides: 2, kg: 0, reps: '20 s', rest: 0, rows: rows(1, 0, 20) });
const wk = (...items) => ({ v: 2, date: '2026-12-27', name: 'Full body A', items, i: 0, tm: null, seen: t0 });
const session = (kind, ...items) => ({ ...wk(...items), kind, side: 0 });
const see = (w, n) => { const v = T.view(w, n, (id) => P.BY[id].name); return [v.big, v.line, v.btns.join(' ')]; };
/** The app is open from a to b: it looks at the clock every second. Gives what ended. */
const watch = (w, a, b) => { const out = []; for (let n = a; n <= b; n += S) out.push(...T.step(w, n, true)); out.push(...T.step(w, b, true)); return out; };
/** Start, and 3 seconds later the set runs. */
const go = (w, n) => { T.start(w, n); watch(w, n, n + 3 * S); return n + 3 * S; };

test('before Start: the time of a timed exercise, or the reps', () => {
  assert.deepEqual(see(wk(walk()), t0), ['5:00', 'Easy pace', 'goSet']);
  assert.deepEqual(see(wk(plank(1)), t0), ['0:20', 'Hold', 'goSet']);
  assert.deepEqual(see(wk(plank()), t0), ['0:20', 'Hold, set 1 of 2', 'goSet']);
  assert.deepEqual(see(wk(press()), t0), ['8 reps', 'Set 1 of 3, 10 kg', 'goSet']);
});
test('3, 2, 1, and Cancel', () => {
  const w = wk(press()); T.start(w, t0);
  assert.deepEqual([0, 999, 1000, 2000, 2999].map((d) => see(w, t0 + d)[0]), ['3', '3', '2', '1', '1']);
  assert.deepEqual(see(w, t0).slice(1), ['Get ready', 'cancel']);
  T.cancel(w, t0 + 2 * S); assert.deepEqual(see(w, t0 + 2 * S), ['8 reps', 'Set 1 of 3, 10 kg', 'goSet']);
  assert.equal(T.total(w, t0 + M), 0);
});
test('a timed exercise counts down, a set of reps counts up', () => {
  const w = wk(walk()), a = go(w, t0);
  assert.deepEqual(see(w, a), ['5:00', 'Easy pace', 'pause endSet']);
  assert.equal(see(w, a + 61 * S)[0], '3:59');
  assert.equal(see(w, a + 5 * M - 1)[0], '0:01');
  const x = wk(press()), b = go(x, t0);
  assert.deepEqual(see(x, b), ['0:00', 'Set 1 of 3', 'pause endSet']); assert.equal(see(x, b + 40 * S)[0], '0:40');
});
test('a rest: what comes next, +30, skip', () => {
  const w = wk(press(2), walk()), a = go(w, t0); T.done(w, a + 40 * S);
  assert.deepEqual(see(w, a + 40 * S), ['1:00', 'Rest, next: set 2', 'pause add30 skip']);
  T.add(w, 30 * S); assert.equal(see(w, a + 50 * S)[0], '1:20');
  T.skipRest(w, a + 51 * S); assert.equal(see(w, a + 51 * S)[0], '8 reps');
  const b = go(w, a + 52 * S); T.done(w, b + 30 * S);
  assert.deepEqual(see(w, b + 30 * S), ['1:00', 'Rest, next: walking', 'pause add30 nextEx']);
});
test('a pause stands still, in a set and in a rest, and +30 works in a pause', () => {
  const w = wk(press()), a = go(w, t0); T.pause(w, a + 10 * S);
  assert.deepEqual(see(w, a + 5 * M), ['0:10', 'Paused', 'goOn endSet']);
  T.resume(w, a + 5 * M); assert.equal(see(w, a + 5 * M + 5 * S)[0], '0:15');
  T.done(w, a + 5 * M + 5 * S); const r = a + 5 * M + 5 * S; T.pause(w, r + 20 * S);
  assert.deepEqual(see(w, r + 9 * M), ['0:40', 'Paused', 'goOn add30 skip']);
  T.add(w, 30 * S); assert.equal(see(w, r + 9 * M)[0], '1:10');
  T.step(w, r + 9 * M, true); assert.equal(w.tm.k, 'rest');
  T.resume(w, r + 9 * M); assert.deepEqual(watch(w, r + 9 * M, r + 9 * M + 70 * S).map((x) => x.at), [r + 9 * M + 70 * S]);
});
test('the saved minutes and seconds are the real ones', () => {
  const one = (it, ms) => { const w = wk(it, press()), a = go(w, t0); const ok = T.done(w, a + ms); return [ok, P.logItem(it)]; };
  assert.equal(one(walk(), M)[1].mins, 1); assert.equal(one(walk(), M)[1].done, 1);
  assert.equal(one(walk(), 4 * M + 40 * S)[1].mins, 5);
  assert.equal(one(walk(), 29 * S)[0], false); assert.equal(one(walk(), 29 * S)[1].done, 0);
  assert.equal(one(plank(), 12.4 * S)[1].list[0].reps, 12);
  assert.equal(one(plank(), 4 * S)[0], false);
  const w = wk(walk(), press()), a = go(w, t0); watch(w, a, a + 5 * M); assert.equal(P.logItem(w.items[0]).mins, 5); // to the end
  T.mark(w, 0, a + 6 * M); assert.equal(P.logItem(w.items[0]).done, 0);
  T.mark(w, 0, a + 6 * M); assert.equal(P.logItem(w.items[0]).mins, 5); // a tick by hand: as planned
  const x = wk(plank(), press()), b = go(x, t0); T.done(x, b + 9 * S); T.mark(x, 0, b + 10 * S); assert.equal(x.items[0].rows[0].reps, 20);
});
test('stopping the whole workout keeps the real time of a cardio exercise that runs, or waits', () => {
  const w = wk(walk(), press()), a = go(w, t0); T.open(w, 1, a + 2 * M); T.close(w, a + 3 * M); assert.equal(P.logItem(w.items[0]).mins, 2);
});
test('"This exercise" is only the time the sets were running', () => {
  const w = wk(press(), walk()); let a = go(w, t0); T.done(w, a + 30 * S);
  a = go(w, a + 5 * M); assert.equal(T.exTime(w, a + 21 * S), 51 * S);
  T.pause(w, a + 21 * S); assert.equal(T.exTime(w, a + 20 * M), 51 * S);
});
test('the total time: from the first set, without get ready, pauses and long times away', () => {
  const w = wk(press()); assert.equal(T.total(w, t0 + 10 * M), 0);
  let a = go(w, t0 + 10 * M); assert.equal(T.total(w, a + 30 * S), 30 * S);
  T.done(w, a + 30 * S); watch(w, a + 30 * S, a + 100 * S); assert.equal(T.total(w, a + 100 * S), 100 * S);
  T.step(w, a + 40 * M, true); assert.equal(T.total(w, a + 40 * M), 100 * S); // the phone was locked
  T.step(w, a + 44 * M, true); assert.equal(T.total(w, a + 44 * M), 100 * S + 4 * M); // 4 minutes away count
  const b = go(w, a + 44 * M); assert.equal(T.total(w, b), 100 * S + 4 * M); T.pause(w, b + 10 * S); T.resume(w, b + 3 * M);
  assert.equal(T.total(w, b + 3 * M), 110 * S + 4 * M);
});
test('locked during a timed exercise: it ends at the right moment, and the rest after it too', () => {
  const w = wk(plank(), press()), a = go(w, t0), out = T.step(w, a + 10 * M, true);
  assert.deepEqual(out, [{ k: 'set', at: a + 20 * S }, { k: 'rest', at: a + 65 * S }]); assert.equal(w.tm, null);
  const x = wk(plank(), press()), b = go(x, t0); T.step(x, b + 30 * S, true); assert.deepEqual(see(x, b + 30 * S), ['0:35', 'Rest, next: set 2', 'pause add30 skip']);
  const y = wk(walk(20), press()), c = go(y, t0); T.step(y, c + 19 * M, true); assert.equal(see(y, c + 19 * M)[0], '1:00'); assert.equal(T.total(y, c + 19 * M), 19 * M);
});
test('locked during a set of reps: after 2 minutes it stops when the person left, and asks', () => {
  const w = wk(press()), a = go(w, t0); watch(w, a, a + 14 * S); T.step(w, a + 15 * M, true);
  assert.deepEqual(see(w, a + 15 * M), ['0:14', 'You were away. Go on with this set, or is it done?', 'goOn endSet']);
  const x = structuredClone(w); T.resume(w, a + 15 * M); assert.equal(see(w, a + 15 * M + 6 * S)[0], '0:20'); assert.equal(T.total(w, a + 15 * M + 6 * S), 20 * S);
  T.done(x, a + 15 * M); assert.equal(x.items[0].rows[0].d, true); assert.equal(x.tm, null); assert.equal(T.exTime(x, a + 15 * M), 14 * S); assert.ok(T.total(x, a + 15 * M) <= 75 * S);
  const y = wk(press()), b = go(y, t0); T.step(y, b + 110 * S, true); assert.equal(see(y, b + 110 * S)[0], '1:50'); // under 2 minutes it goes on
});
test('locked during get ready and during a rest', () => {
  const w = wk(press()); T.start(w, t0); T.step(w, t0 + 10 * M, true); assert.equal(see(w, t0 + 10 * M)[0], '0:00'); assert.ok(w.tm.away);
  const x = wk(press()), a = go(x, t0); T.done(x, a + 20 * S); T.step(x, a + 50 * S, true); assert.equal(see(x, a + 50 * S)[0], '0:30');
});
test('another exercise: the set waits there, a rest goes on', () => {
  const w = wk(press(), walk()), a = go(w, t0); T.open(w, 1, a + 10 * S);
  assert.equal(see(w, a + 10 * S)[0], '5:00'); T.open(w, 0, a + 4 * M); assert.deepEqual(see(w, a + 4 * M), ['0:10', 'Paused', 'goOn endSet']);
  T.resume(w, a + 4 * M); T.done(w, a + 4 * M + 5 * S); const r = a + 4 * M + 5 * S; T.open(w, 1, r + 5 * S); assert.equal(see(w, r + 10 * S)[0], '0:50');
});
test('all numbers change together, once a second', () => {
  const w = wk(press()), a = go(w, t0 + 137); T.done(w, a + 12345); let was;
  assert.equal(T.wait(w, a + 12345), 1000); assert.equal(T.wait(w, a + 12745), 600);
  for (let n = a + 12345; n < a + 40000; n += T.wait(w, n)) { const now = [T.secs(w.tm, T.whole(w, n + 7)), Math.floor(T.total(w, T.whole(w, n + 7)) / 1000)]; if (was) assert.deepEqual(now, [was[0] - 1, was[1] + 1]); was = now; }
});
test('from one hour: 1:05:20', () => assert.deepEqual([0, 5, 65, 3599, 3920].map(T.fmt), ['0:00', '0:05', '1:05', '59:59', '1:05:20']));
test('midnight and the change to summer time change nothing', () => {
  for (const s of ['2026-12-27T23:58:00+01:00', '2027-03-28T01:58:00+01:00']) {
    const w = wk(walk(), press()), n = Date.parse(s), a = go(w, n); assert.equal(see(w, a + 4 * M)[0], '1:00'); assert.equal(T.total(w, a + 4 * M), 4 * M);
    watch(w, a, a + 5 * M); assert.equal(w.items[0].rows[0].d, true); assert.equal(w.date, '2026-12-27');
  }
});
test('forgotten after 6 hours, not before', () => {
  const w = wk(press()); assert.equal(T.forgotten(w, t0 + 6 * 60 * M), false); assert.equal(T.forgotten(w, t0 + 6 * 60 * M + 1), true);
  assert.equal(T.forgotten({ ...w, finish: true }, t0 + 99 * 60 * M), false);
});
test('"It hurts" stops the clock', () => {
  const w = wk(plank(), press()), a = go(w, t0); T.pause(w, a + 7 * S); w.hurt = true; T.step(w, a + 5 * M, true); assert.equal(see(w, a + 5 * M)[0], '0:13'); assert.equal(w.items[0].rows[0].d, false);
});
test('a stretching session: both sides, real seconds, and it waits after a long time away', () => {
  const w = session('stretch', hug(), plank(1)); let a = go(w, t0); assert.equal(see(w, a)[0], '0:20');
  watch(w, a, a + 20 * S); assert.equal(w.side, 1); assert.deepEqual(see(w, a + 20 * S), ['5', 'Now change side', 'cancel']);
  a += 25 * S; watch(w, a, a + 10 * S); assert.equal(T.sideDone(w, a + 10 * S), false);
  assert.equal(w.items[0].rows[0].reps, 15); assert.equal(w.i, 1); // 20 and 10 seconds
  a += 15 * S; T.step(w, a, true); assert.deepEqual(T.step(w, a + 20 * S, true).map((x) => x.k), ['set', 'over']);
  const x = session('stretch', hug(), plank(1)), b = go(x, t0); T.step(x, b + 9 * M, true); assert.equal(x.side, 1); assert.equal(x.tm, null);
  const y = session('stretch', hug(), plank(1)); go(y, t0); T.skip(y, t0 + 5 * S); assert.equal(y.items[0].rows[0].d, false); assert.equal(y.i, 1);
});
test('a cardio session ends at the right moment, also when the phone is locked', () => {
  const w = session('cardio', walk(10)), a = go(w, t0); assert.deepEqual(T.step(w, a + 60 * M, true).at(-1), { k: 'over', at: a + 10 * M });
  T.close(w, a + 10 * M); assert.equal(w.secs, 600); assert.equal(P.logItem(w.items[0]).mins, 10);
  const x = session('cardio', walk(10)), b = go(x, t0); assert.equal(T.sideDone(x, b + 90 * S), true); T.close(x, b + 90 * S); assert.equal(x.secs, 90); assert.equal(P.logItem(x.items[0]).mins, 2);
});
test('a workout from the version before still opens', () => {
  const old = (tm, more) => { const w = { date: '2026-12-27', name: 'Full body A', items: [plank(), press()], i: 0, t0: t0 - 9 * M, tm, ...more }; w.items[0].rows[0].d = true; if (!more?.items) w.items[0].t0 = t0 - 2 * M; return T.upgrade(w, t0); };
  let w = old({ k: 'rest', at: t0 - 20 * S, end: t0 + 25 * S }); assert.equal(see(w, t0)[0], '0:25'); assert.equal(T.total(w, t0), 9 * M);
  w = old({ k: 'set', at: t0 - 5 * S }, { i: 1 }); assert.equal(see(w, t0)[0], '0:05');
  w = old({ k: 'pause', was: 'run', left: 7 * S, len: 20 * S }, { kind: 'stretch', side: 0 }); assert.equal(see(w, t0 + M)[0], '0:07'); T.resume(w, t0 + M); assert.equal(see(w, t0 + M + 2 * S)[0], '0:05');
  assert.equal(old(null, { finish: true, t1: t0 }).secs, 540);
  assert.equal(T.forgotten(old(null, { t0: t0 - 24 * 60 * M, items: [press()], }), t0), true);
});
