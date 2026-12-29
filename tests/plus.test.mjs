// EasyFit Plus: rested muscles, the daily check, new bests, the week and the programs. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';
import '../plus.js';

const P = globalThis.EasyPlan, Q = globalThis.EasyPlus;
const at = (d, t = '18:00') => P.dateOf(d, t);
const legs = (date, more = {}) => ({ date, name: 'Lower body A', feel: 'good', pain: 0, items: [{ id: 'leg-press', kg: 40, sets: 3, done: 3, list: [{ kg: 40, reps: 10 }, { kg: 40, reps: 10 }, { kg: 40, reps: 10 }] }, { id: 'leg-extension', kg: 20, sets: 3, done: 3 }], ...more });
const H = { goal: 'build', picks: [], weight: 70, height: 170, age: 30, exp: 'some', limitKg: 40, weights: [], scan: {}, report: { avoid: [] }, stops: [], stopsAnswered: true, surgery: 'no', surgeries: [], pain: 'no', pains: [] };
const ST = { lift: {}, log: [], hurt: {} };

test('every strength and cardio exercise has its muscles, and only known ones', () => {
  for (const e of P.EX) { if (e.kind === 'stretch') continue; assert.ok(Q.WORK[e.id], e.id); for (const m of Object.keys(Q.WORK[e.id])) assert.ok(Q.MUSCLES[m], m); }
  for (const m of Object.keys(Q.MUSCLES)) assert.ok(Q.forMuscle(m).length, m);
});
test('muscles get tired, then rest', () => {
  const log = [legs('2026-12-28')], now = Q.tired(log, at('2026-12-28', '19:00')), next = Q.tired(log, at('2026-12-29')), later = Q.tired(log, at('2027-01-01'));
  assert.ok(now.quads > next.quads && next.quads > later.quads); assert.equal(later.quads, 0); assert.equal(now.chest, 0); assert.equal(Q.word(now.quads), 'Tired');
  assert.equal(Q.tired([{ ...legs('2026-12-28'), kind: 'stretch' }], at('2026-12-28')).quads, 0);
  assert.equal(Q.wait('quads', 0.1), 0); assert.ok(Q.wait('quads', 0.8) > Q.wait('quads', 0.4));
});
test('the daily check only makes a workout lighter', () => {
  const c = P.check(H), items = P.build('Full body A', H, c, ST).items;
  for (const e of ['great', 'ok', 'tired']) for (const sore of [[], ['quads'], ['chest', 'lats'], Object.keys(Q.MUSCLES)]) {
    const r = Q.lighter(items, { e, sore }).items;
    assert.ok(r.length > 0 && r.length <= items.length);
    for (const i of r) { const o = items.find((x) => x.id === i.id); assert.ok(o); assert.ok(i.sets <= o.sets && i.kg === o.kg && i.reps === o.reps && (i.rest || 0) >= (o.rest || 0), i.id); assert.ok(i.sets == null || i.sets >= 1); }
  }
  assert.deepEqual(Q.lighter(items, null).items, items);
});
test('new bests: only when it is better than before, and never the first time', () => {
  const up = legs('2026-12-29'); up.items[0] = { id: 'leg-press', kg: 45, sets: 1, done: 1, list: [{ kg: 45, reps: 8 }, { kg: 90, reps: 1, w: true }] };
  assert.deepEqual(Q.records(up, []), []);
  assert.deepEqual(Q.records(up, [legs('2026-12-22')]), [{ id: 'leg-press', k: 'kg', now: 45, was: 40 }]);
  assert.deepEqual(Q.records(legs('2026-12-29'), [legs('2026-12-22')]), []);
  const hold = (reps) => ({ date: '2026-12-29', items: [{ id: 'plank', kg: 0, done: 1, list: [{ kg: 0, reps }] }] });
  assert.equal(Q.recordText(Q.records(hold(40), [hold(30)])[0]), '40 s');
});
test('the week starts on Monday and is compared with the week before', () => {
  const w = Q.week([legs('2026-12-21', { secs: 1800 }), legs('2026-12-28', { secs: 2400 }), legs('2027-01-03')], '2026-12-30', 0);
  assert.equal(w.from, '2026-12-28'); assert.equal(w.now.n, 2); assert.equal(w.was.n, 1); assert.equal(w.now.secs, 2400); assert.equal(w.now.kg, 2400); assert.equal(w.now.top[0], 'quads');
  assert.equal(Q.week([], '2026-12-30', 0).now.n, 0);
});
test('programs fit in the schedule, and people with limits keep their rest days', () => {
  const s = P.schedule({}, '2026-12-29'), lim = { ...H, pain: 'yes', painOn: '2026-12-29', pains: [{ area: 'knee', score: 3 }] };
  for (const p of Q.PROGRAMS) for (const h of [H, lim, { ...H, exp: 'new', age: 70 }]) {
    const c = P.check(h, at('2026-12-29')), r = Q.join(p, s, c, h, ST, '2026-12-29');
    assert.equal(r.sch.week.length, 7); assert.ok(r.sch.week.some((l) => l.length), p.id); assert.equal(P.newClash(s, r.sch, c, '2026-12-29'), '', p.id);
    for (const l of r.sch.week) for (const x of l) if (x.k === 'cardio') { assert.ok(!P.blocked(x.act, c, {})); assert.ok(x.mins <= 30); }
    // The phone reads it back from the storage and from a backup.
    const back = P.schedule(JSON.parse(JSON.stringify(r.sch)), '2026-12-29'); assert.deepEqual(back.week, r.sch.week);
    for (let d = 0; d < 7; d++) for (const x of P.dayPlan(back, P.plus('2026-12-28', d), []).list) assert.ok(x.name, p.id);
  }
});
test('a program knows its week and its end', () => {
  const s = Q.join(Q.program('start'), P.schedule({}, '2026-12-01'), P.check(H), H, ST, '2026-12-01').sch, on = { id: 'start', from: '2026-12-01' };
  assert.equal(Q.where(null, s, [], '2026-12-29'), null);
  const w = Q.where(on, s, [legs('2026-12-01'), legs('2026-12-01'), legs('2026-12-09'), legs('2026-11-01')], '2026-12-10');
  assert.deepEqual([w.week, w.done, w.all, w.over], [2, 2, 12, false]); assert.ok(Q.where(on, s, [], '2026-12-29').over);
});
test('a backup keeps the program, and nothing strange gets in', () => {
  const day = '2026-12-28', make = (prog) => JSON.parse(JSON.stringify({ app: 'easyfit', v: 1, health: { goal: 'build', picks: ['Chest'], weight: 70, height: 170, age: 30, exp: 'some', limitKg: 15, weights: [], scan: {}, report: { avoid: [] }, stops: [], stopsAnswered: true, surgery: 'no', surgeries: [], pain: 'no', pains: [] }, training: { lift: {}, log: [], hurt: {} }, mine: { at: 'gym', gear: null, own: [], edits: {}, prog } }));
  assert.deepEqual(P.readBackup(make({ id: 'lean', from: day, more: 'x' })).mine.prog, { id: 'lean', from: day });
  assert.equal(P.readBackup(make(null)).mine.prog, null);
  assert.equal(P.readBackup(make(undefined)).mine.prog, null);
  for (const p of [{ id: '<b>', from: day }, { id: 'lean', from: 'soon' }]) { let b; try { b = P.readBackup(make(p)); } catch { b = null; } assert.ok(!b || !b.mine || !b.mine.prog); }
  for (const p of Q.PROGRAMS) assert.equal(P.readBackup(make({ id: p.id, from: day })).mine.prog.id, p.id);
});
