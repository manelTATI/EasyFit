// The numbers behind the charts. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';

const P = globalThis.EasyPlan, s = (kg, reps, w = false) => ({ kg, reps, w });
const log = [
  { date: '2026-07-03', name: 'Upper body A', secs: 3000, items: [{ id: 'leg-press', kg: 10, sets: 2, done: 2 }] },
  { date: '2026-12-01', name: 'Full body A', secs: 1800, items: [{ id: 'leg-press', kg: 15, sets: 2, done: 2, list: [s(40, 5, true), s(10, 12), s(15, 6)] }, { id: 'db-curl', kg: 4, sets: 1, done: 1, list: [s(4, 10)] }, { id: 'walk', mins: 5, done: 1 }] },
  { date: '2026-12-10', name: 'Full body stretch', kind: 'stretch', secs: 600, items: [{ id: 'quad-stretch', done: 2 }] },
  { date: '2026-12-12', name: 'Free workout', secs: 600, items: [{ id: 'leg-press', kg: 10, sets: 1, done: 1, list: [s(10, 20)] }, { id: 'plank', done: 2, sets: 2, list: [s(0, 30), s(0, 45)] }] }
];
test('estimated one rep max: only for 12 reps or fewer', () => {
  assert.equal(P.oneRm(30, 10), 40);
  assert.equal(P.oneRm(30, 12), 42);
  assert.equal(P.oneRm(30, 13), 0);
  assert.equal(P.oneRm(0, 5), 0);
});
test('charts of one exercise: no warm-ups, nothing made up for old workouts', () => {
  assert.deepEqual(P.series('leg-press', log, 'kg').map((x) => x.v), [10, 15, 10]);
  assert.deepEqual(P.series('leg-press', log, 'set').map((x) => x.text), ['10 kg × 12', '10 kg × 20']);
  assert.deepEqual(P.series('leg-press', log, 'max').map((x) => x.d), ['2026-12-01']); // 20 reps say nothing
  assert.deepEqual(P.series('plank', log, 'reps').map((x) => x.text), ['45 s']);
  assert.deepEqual(P.series('walk', log, 'mins').map((x) => x.v), [5]);
  assert.deepEqual(P.series('chest-press', log, 'kg'), []);
});
test('six months, also over a new year', () => {
  const m = P.months(log, '2026-12-21');
  assert.deepEqual(m.map((x) => x.m), ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepEqual([m[0].n, m[0].mins, m[0].kg], [1, 50, 0]);
  assert.deepEqual([m[5].n, m[5].mins, m[5].kg], [3, 50, 120 + 90 + 80 + 200]);
  assert.equal(P.months([], '2027-02-01')[0].m, '2026-09');
});
test('muscle balance: 30 days, no cardio, no stretching', () => {
  assert.deepEqual(P.balance(log, '2026-12-21'), { Shoulders: 0, Chest: 0, Core: 2, Legs: 3, Back: 0, Arms: 1 });
  assert.equal(P.balance(log, '2027-02-21').Legs, 0);
});
