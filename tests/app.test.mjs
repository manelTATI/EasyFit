// Offline files and achievements. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import '../plan.js';
import { files, fingerprint, stamped } from '../tools/stamp.mjs';

const P = globalThis.EasyPlan;
const log = (...dates) => dates.map((date) => ({ date, items: [{ id: 'leg-press', done: 3 }] }));
const got = (l) => P.badges(l).filter((b) => b.got).map((b) => b.id);

test('every offline file exists, and every exercise picture is kept offline', () => {
  const list = files();
  for (const f of list) assert.ok(existsSync(new URL('../' + (f === './' ? 'index.html' : f), import.meta.url)), f);
  for (const e of P.EX) for (const end of e.mins ? ['start'] : ['start', 'finish']) assert.ok(list.includes(`img/ex/${e.id}-${end}.webp`), e.id);
});
test('sw.js has the version of the current files (if not: npm run stamp)', () => assert.equal(stamped(), fingerprint()));

test('achievements count workouts and weeks in a row', () => {
  assert.deepEqual(got([]), []);
  assert.deepEqual(got(log('2026-12-22')), ['w1']);
  // Sunday and the Monday after are two weeks, also across the new year.
  assert.ok(got(log('2026-12-27', '2026-12-28')).includes('s2'));
  assert.ok(!got(log('2026-12-21', '2026-12-27')).includes('s2'));
  assert.equal(P.streak(log('2026-12-01', '2026-12-22', '2026-12-29', '2027-01-05')).best, 3);
});
test('the week streak stays until a full week is missed', () => {
  const l = log('2026-12-15', '2026-12-22');
  assert.equal(P.streak(l, '2026-12-30').now, 2);
  assert.equal(P.streak(l, '2027-01-04').now, 0);
});

const backup = (more = {}) => ({
  app: 'easyfit', v: 1,
  health: { name: 'Sam', goal: 'build', picks: ['Chest'], weight: 70, height: 170, age: 30, exp: 'some', limitKg: 15, weights: [{ d: '2026-12-01', kg: 70 }], scan: {}, report: { avoid: ['overhead'] }, stops: [], stopsAnswered: true, surgery: 'yes', surgeries: [{ area: 'knee', date: '2026-10-01', cleared: 'yes' }], pain: 'yes', pains: [{ area: 'back', score: 4 }], ...more },
  training: { lift: { 'leg-press': 12.5 }, log: [{ date: '2026-12-22', name: 'Full body A', feel: 'good', pain: 1, base: 0, items: [{ id: 'leg-press', kg: 10, sets: 3, done: 3 }] }], hurt: { 'chest-fly': '2026-12-20' }, notes: { 'leg-press': 'Seat 4' }, badges: { w1: '2026-12-22' } },
  schedule: { days: [true, false, true, false, true, false, false], time: '18:00', lead: 30 },
});
test('a backup comes back with the same limits', () => {
  const b = backup(), r = P.readBackup(JSON.parse(JSON.stringify(b)));
  assert.deepEqual(P.check(r.health), P.check(b.health));
  assert.equal(r.training.notes['leg-press'], 'Seat 4');
  assert.deepEqual(r.training.hurt, b.training.hurt);
});
test('a damaged or strange backup is refused, never half read', () => {
  assert.equal(P.readBackup(null), null);
  assert.equal(P.readBackup({ app: 'other' }), null);
  for (const h of [{ surgeries: [{ area: 'knees', cleared: 'yes' }] }, { pains: [{ area: 'back', score: 40 }] }, { report: { avoid: ['<img>'] } }, { stops: ['x'] }, { weight: '70' }, { surgeries: [null] }]) assert.equal(P.readBackup(backup(h)), null, JSON.stringify(h));
  const b = backup(); b.training.log[0].name = '<b>x</b>'; assert.equal(P.readBackup(b), null);
});
