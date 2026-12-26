// Sets, warm-ups, total weight, and the log. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';

const P = globalThis.EasyPlan, r = (kg, reps, w = false, d = true) => ({ kg, reps, w, d });
const h = { weight: 78, height: 175, age: 30, exp: 'some', goal: 'build', picks: [], limitKg: 40, stopsAnswered: true, stops: [], surgery: 'no', pain: 'no' }, c = P.check(h);

test('a new table starts at the low end of the plan', () => {
  assert.deepEqual(P.rows({ sets: 2, kg: 10, reps: '8-12' }), [r(10, 8, false, false), r(10, 8, false, false)]);
  assert.equal(P.rows({ sets: 1, kg: 0, reps: '30 s', secs: 30 })[0].reps, 30);
  assert.deepEqual(P.oldRows({ sd: [true, false], kg: 10, reps: '8-12' }).map((x) => [x.d, x.reps]), [[true, 0], [false, 8]]); // reps are never made up
});
test('total weight: no warm-ups, twice for two dumbbells, nothing for old workouts', () => {
  const l = [r(5, 15, true), r(10, 12), r(12.5, 8)];
  assert.equal(P.volume('leg-press', l), 220);
  assert.equal(P.volume('db-curl', [r(4, 10)]), 80);
  assert.equal(P.volume('db-row', [r(4, 10)]), 40);
  assert.equal(P.volume('plank', [r(0, 30)]), 0);
  assert.equal(P.volume('leg-press', undefined), 0);
});
test('the log keeps kg, sets and done as they were, plus each set', () => {
  assert.deepEqual(P.logItem({ id: 'leg-press', kg: 10, rows: [r(5, 15, true), r(10, 12), r(12.5, 8), r(12.5, 8, false, false)] }), { id: 'leg-press', kg: 12.5, sets: 3, mins: undefined, done: 2, list: [{ kg: 5, reps: 15, w: true }, { kg: 10, reps: 12, w: false }, { kg: 12.5, reps: 8, w: false }] });
  assert.equal(P.logItem({ id: 'walk', mins: 5, rows: [r(0, 0)] }).list, undefined);
});
test('last time: the same set, and only the kg from old workouts', () => {
  const log = [{ items: [{ id: 'leg-press', kg: 10, done: 2 }] }, { items: [{ id: 'chest-press', kg: 10, done: 2, list: [{ kg: 5, reps: 15, w: true }, { kg: 10, reps: 12, w: false }] }] }];
  assert.deepEqual(P.lastSet('leg-press', 1, false, log), { kg: 10, reps: 0 });
  assert.equal(P.lastSet('leg-press', 2, false, log), null);
  assert.equal(P.lastSet('chest-press', 0, false, log).reps, 12);
  assert.equal(P.lastSet('chest-press', 0, true, log).reps, 15);
});
test('different weights in one workout: the next one goes on from the lightest real set', () => {
  const e = (feel, pain = 0) => ({ feel, pain, base: 0, items: [{ id: 'leg-press', kg: 20, sets: 2, done: 2, list: [{ kg: 5, reps: 10, w: true }, { kg: 15, reps: 10, w: false }, { kg: 20, reps: 6, w: false }] }] });
  assert.equal(P.adapt(e('good'), h, c, {}).lift['leg-press'], 15);
  assert.equal(P.adapt(e('easy'), h, c, {}).lift['leg-press'], 17.5);
  assert.equal(P.adapt(e('good', 8), h, c, {}).lift['leg-press'], 12.5);
});
test('more sets: 10 at most, and with limits not more than the plan', () => {
  assert.equal(P.maxSets(h, c, {}), 10);
  const k = { ...h, pain: 'yes', pains: [{ area: 'neck', score: 2 }] };
  assert.equal(P.maxSets(k, P.check(k), {}), 2);
});
test('backups: new sets, old workouts, own names, own schedule; nothing strange gets in', () => {
  const file = (training, more = {}) => JSON.parse(JSON.stringify({ app: 'easyfit', v: 1, health: h, training, saved: {}, ...more }));
  const it = { id: 'leg-press', kg: 10, sets: 2, done: 2 }, day = (more) => ({ date: '2026-12-10', name: 'Upper body A', feel: 'good', pain: 0, base: 0, items: [it], ...more });
  const old = P.readBackup(file({ lift: {}, log: [day()], hurt: {} }, { schedule: { days: [true, false, true, false, false, false, false], time: '18:00', lead: 30 } }));
  assert.ok(old); assert.equal(old.training.log[0].items[0].list, undefined); assert.equal(P.dayPlan(P.schedule(old.schedule, '2026-12-21'), '2026-12-23').list.length, 1);
  const mine = { at: 'home', gear: ['band'], own: [{ id: 'wabc', name: 'Arms <b>', items: [{ id: 'db-curl', sets: 3, reps: 10, rest: 60 }] }] };
  const sch = { ...P.schedule({}, '2026-12-21'), over: { '2026-12-25': [{ k: 'own', id: 'wabc', t: '09:00', at: 'home' }, { k: 'cardio', act: 'walk', mins: 20, t: '18:00', at: '' }] }, pauses: [{ from: '2026-12-26', to: '2027-01-02' }] };
  const now = P.readBackup(file({ lift: {}, fix: { 'leg-press': true }, log: [day({ name: 'Arms <b>', own: true, lim: true, items: [{ ...it, list: [{ kg: 5, reps: 15, w: true }, { kg: 10, reps: 12, w: false }] }] })], hurt: {} }, { mine, schedule: sch }));
  assert.ok(now); assert.deepEqual(now.training.log[0].items[0].list[0], { kg: 5, reps: 15, w: true }); assert.equal(now.mine.own[0].name, 'Arms <b>'); assert.equal(now.training.fix['leg-press'], true); assert.equal(now.schedule.over['2026-12-25'].length, 2);
  assert.equal(P.readBackup(file({ lift: {}, log: [day({ name: 'Anything' })], hurt: {} })), null);
  assert.equal(P.readBackup(file({ lift: {}, log: [day({ items: [{ ...it, list: [{ kg: 5, reps: '<b>' }] }] })], hurt: {} })), null);
  assert.equal(P.readBackup(file({ lift: {}, log: [], hurt: {} }, { schedule: { ...sch, week: [[], []] } })), null);
  assert.ok(P.readBackup(file({ lift: {}, log: Array(1000).fill(day()), hurt: {} }))); assert.equal(P.readBackup(file({ lift: {}, log: Array(1001).fill(day()), hurt: {} })), null);
});
test('my version of a suggestion: only what I changed is fixed, and the safety rules still win', () => {
  const list = [{ id: 'walk', mins: 5 }, { id: 'leg-press' }, { id: 'chest-press', sets: 5, reps: 12 }], p = P.edited('Upper body A', list, h, c, {});
  assert.deepEqual(p.items.map((i) => [i.id, i.k]), [['walk', 0], ['leg-press', 1], ['chest-press', 2]]);
  const plain = P.item('leg-press', h, c, {});
  assert.deepEqual([p.items[1].sets, p.items[1].reps, p.items[1].rest], [plain.sets, plain.reps, plain.rest]);
  assert.deepEqual([p.items[2].sets, p.items[2].reps], [5, '12']); assert.equal(p.name, 'Upper body A'); assert.ok(!p.own);
  const k = { ...h, pain: 'yes', pains: [{ area: 'knee', score: 6 }] }, q = P.edited('Upper body A', list, k, P.check(k), {});
  assert.ok(q.all[1].no); assert.ok(q.items.every((i) => i.id !== 'leg-press')); assert.equal(q.items.at(-1).k, 2);
  assert.ok(q.items.at(-1).sets <= P.rhythm(k, P.check(k), {}).sets);
});
test('backups keep my versions, and nothing strange gets in', () => {
  const file = (edits) => JSON.parse(JSON.stringify({ app: 'easyfit', v: 1, health: h, training: { lift: {}, log: [], hurt: {} }, saved: {}, mine: { at: 'gym', gear: null, own: [], edits } }));
  assert.deepEqual(P.readBackup(file({ 'Upper body A': [{ id: 'leg-press' }, { id: 'chest-press', sets: 5 }] })).mine.edits, { 'Upper body A': [{ id: 'leg-press' }, { id: 'chest-press', sets: 5 }] });
  assert.deepEqual(P.readBackup(file(undefined)).mine.edits, {});
  for (const bad of [{ Strange: [] }, { 'Upper body A': [{ id: 'nope' }] }, { 'Upper body A': [{ id: 'leg-press', sets: '<b>' }] }]) assert.equal(P.readBackup(file(bad)), null);
});
