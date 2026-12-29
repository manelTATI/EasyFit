// The schedule, reminders and calendar, and who can start what today. Run: npm test
process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';

const P = globalThis.EasyPlan, T = '2026-12-21'; // a Monday
const at = (d, t = '12:00') => P.dateOf(d, t);
const person = (more = {}) => ({ weight: 78, height: 175, age: 30, exp: 'some', goal: 'build', picks: [], stopsAnswered: true, stops: [], surgery: 'no', pain: 'no', ...more });
const knee = person({ surgery: 'yes', surgeries: [{ area: 'knee', date: '2026-06-20', cleared: 'yes' }] });
const lim = P.check(knee, at(T)), free = P.check(person(), at(T));
const old = { days: [true, true, false, true, true, false, false], time: '07:30', lead: 15 };
const S = () => P.schedule(old, T);
const names = (s, from = T, n = 7, mine) => Array.from({ length: n }, (_, i) => P.dayPlan(s, P.plus(from, i), mine).list.map((x) => x.name).join('+'));
const WEEK = ['Upper body A', 'Lower body A', '', 'Upper body B', 'Lower body B', '', ''];

test('an old schedule still opens: same days, same time, EasyFit\'s suggestions', () => {
  assert.deepEqual(names(S()), WEEK);
  assert.equal(P.dayPlan(S(), T).list[0].t, '07:30');
  assert.deepEqual(names(P.schedule({ days: [true, false, true, false, true, false, false], time: '18:00', lead: 30 }, T)), ['Full body A', '', 'Full body B', '', 'Full body A', '', '']);
});
test('move: just this week, then the week after is normal', () => {
  const s = P.moveTo(S(), P.plus(T, 1), 0, P.plus(T, 2), 'move', false, T);
  assert.deepEqual(names(s), ['Upper body A', '', 'Lower body A', 'Upper body B', 'Lower body B', '', '']);
  assert.deepEqual(names(s, P.plus(T, 7)), WEEK);
  assert.deepEqual(names(S()), WEEK); // the old one did not change, so Undo works
});
test('move every week, swap, both, copy, skip and empty', () => {
  const [mon, tue, wed] = [T, P.plus(T, 1), P.plus(T, 2)];
  assert.deepEqual(names(P.moveTo(S(), tue, 0, wed, 'move', true, T), P.plus(T, 7)), ['Upper body A', '', 'Lower body A', 'Upper body B', 'Lower body B', '', '']);
  assert.deepEqual(names(P.moveTo(S(), mon, 0, tue, 'swap', true, T)).slice(0, 2), ['Lower body A', 'Upper body A']);
  const both = P.moveTo(S(), mon, 0, tue, 'both', false, T), l = P.dayPlan(both, tue).list;
  assert.deepEqual(l.map((x) => [x.name, x.t]), [['Lower body A', '07:30'], ['Upper body A', '08:30']]);
  assert.deepEqual(P.moveTo(both, P.plus(T, 3), 0, tue, 'both', false, T), both); // two sessions a day at most
  assert.equal(names(P.copyDay(S(), mon, wed, false, T))[2], 'Upper body A');
  assert.equal(names(P.setDay(S(), mon, [], false, T))[0], '');
  assert.deepEqual(names(P.clearWeek(S(), T, true, T)).join(''), '');
  const one = P.clearWeek(S(), T, false, T); assert.equal(names(one).join(''), ''); assert.deepEqual(names(one, P.plus(T, 7)), WEEK);
});
test('a week at home: Home A and Home B take turns, and two days in a row give a tip', () => {
  const home = { at: 'home' }, l = [0, 1, 3, 4].map((d) => P.dayPlan(S(), P.plus(T, d)).list[0]);
  assert.deepEqual(l.map((x) => P.nameAt(x.name, home)), ['Home A', 'Home B', 'Home A', 'Home B']);
  assert.deepEqual(l.map((x) => P.nameAt(x.name, { at: 'gym' })), ['Upper body A', 'Lower body A', 'Upper body B', 'Lower body B']);
  assert.deepEqual(['Full body A', 'Full body B', 'Home B'].map((n) => P.nameAt(n, home)), ['Home A', 'Home B', 'Home B']);
  assert.deepEqual(P.weekTips(S(), T, [], { at: 'gym' }), []); assert.deepEqual(P.weekTips(S(), T, [], home), [{ k: 'same', i: 0 }]);
});
test('two sessions with two times, in order, and which one is done', () => {
  const s = P.setDay(S(), T, [{ k: 'stretch', n: 'Full body stretch', t: '20:00', at: 'home' }, { k: 'cardio', act: 'walk', mins: 20, t: '07:00' }], false, T), l = P.dayPlan(s, T).list;
  assert.deepEqual(l.map((x) => x.t + ' ' + x.name), ['07:00 Walking, 20 min', '20:00 Full body stretch']);
  assert.deepEqual(P.doneOn(l, [{ kind: 'stretch', name: 'Full body stretch' }]), [false, true]);
  assert.deepEqual(P.doneOn(l, [{ name: 'Home A' }]), [true, false]);
});
test('with limits: two days in a row or two on one day is refused, and a free day is offered', () => {
  const s = P.setDays(S(), [true, false, false, true, false, false, false], T), tue = P.plus(T, 1), x = [{ k: 'auto', t: '18:00' }];
  assert.equal(P.newClash(s, P.setDay(s, tue, x, false, T), lim, T), tue);
  assert.equal(P.newClash(s, P.setDay(s, tue, x, false, T), free, T), '');
  assert.equal(P.newClash(s, P.setDay(s, T, [x[0], x[0]], false, T), lim, T), T);
  assert.equal(P.nextFree(s, tue), P.plus(T, 5));
  assert.equal(P.newClash(s, P.setDay(s, P.plus(T, 5), x, false, T), lim, T), '');
  assert.equal(P.newClash(s, P.setDay(s, P.plus(T, 6), x, true, T), lim, T), P.plus(T, 7)); // Sunday, then Monday
  assert.equal(P.newClash(S(), P.setDay(S(), P.plus(T, 1), [], true, T), lim, T), ''); // making a bad week better is fine
});
test('tips for the others, never a no', () => {
  assert.deepEqual(P.weekTips(S(), T), []);
  assert.deepEqual(P.weekTips(P.setDays(S(), [true, true, false, false, true, false, false], T), T).map((t) => t.k), ['same']);
  assert.ok(P.weekTips(P.setDays(S(), Array(7).fill(true), T), T).some((t) => t.k === 'norest'));
});
test('a missed day is asked once, and never about the time before the schedule', () => {
  const now = at(P.plus(T, 2)), s = S();
  assert.equal(P.missed(s, [], now).name, 'Lower body A');
  assert.equal(P.missed(s, [{ date: T }, { date: P.plus(T, 1) }], now), null);
  assert.equal(P.missed({ ...s, asked: P.plus(T, 1) }, [], now), null);
  assert.equal(P.missed({ ...s, since: P.plus(T, 2) }, [], now), null);
  assert.equal(P.missed(P.pause(s, P.plus(T, 9), T), [], now), null);
});
test('a deleted workout of my own: its days go back to EasyFit\'s suggestion', () => {
  const mine = [{ id: 'w1', name: 'Arms', items: [{ id: 'db-curl' }] }], s = P.setDay(S(), T, [{ k: 'own', id: 'w1', t: '18:00' }], true, T);
  assert.equal(names(s, T, 7, mine)[0], 'Arms');
  for (const x of [s, P.dropOwn(s, 'w1', T)]) assert.match(names(x, T, 7, [])[0], /body/);
  assert.ok(!JSON.stringify(P.dropOwn(s, 'w1', T)).includes('own'));
});
test('a pause: no plan, no reminders, 60 days at most, also over summer time, and the weeks in a row stay', () => {
  const t = '2027-03-22', s = { ...S(), since: t }, p = P.pause(s, '2027-04-04', t);
  assert.equal(names(p, t, 14).join(''), '');
  assert.equal(names(p, '2027-04-05', 1)[0], 'Upper body A');
  const m = P.moments(p, [], at(t));
  assert.equal(new Date(m[0].at).getTime(), at('2027-04-05', '07:15').getTime());
  assert.equal(m[0].at, '2027-04-05T05:15:00.000Z'); // summer time
  assert.equal(P.moments(s, [], at(t))[0].at, '2027-03-23T06:15:00.000Z'); // winter time
  assert.equal(P.pause(s, '2028-01-01', t).pauses[0].to, P.plus(t, 59));
  assert.equal(names(P.unpause(p, P.plus(t, 3)), P.plus(t, 3), 1)[0], 'Upper body B');
  const log = [{ date: '2027-03-16' }, { date: '2027-04-06' }];
  assert.equal(P.streak(log, '2027-04-07').now, 1);
  assert.equal(P.streak(log, '2027-04-07', p.pauses).now, 2);
});
test('reminders: exact moments, none for what is done, 120 at most, and no names go out', () => {
  const s = P.setDay({ ...S(), lead: 30 }, T, [{ k: 'auto', t: '18:00' }], false, T), m = P.moments(s, [], at(T, '07:00'));
  assert.deepEqual(m.slice(0, 2).map((x) => [x.at, x.early]), [['2026-12-21T07:00:00.000Z', true], ['2026-12-21T16:30:00.000Z', false]]);
  assert.ok(P.moments(s, [{ date: T, name: 'Upper body A' }], at(T, '07:00'))[0].at > '2026-12-22');
  assert.equal(P.moments({ ...s, week: Array(7).fill([{ k: 'auto', t: '12:00' }, { k: 'auto', t: '19:00' }]) }, [], at(T)).length, 120);
  assert.ok(m.every((x) => new Date(x.at) - at(T) < 57 * 864e5));
});
test('the calendar file: each day its own time, without the dates that changed, plus single events', () => {
  let s = P.setDay(S(), T, [{ k: 'cardio', act: 'walk', mins: 20, t: '09:15' }], true, T);
  s = P.moveTo(s, P.plus(T, 8), 0, P.plus(T, 9), 'move', false, T);
  const c = P.calendar(s, at(T), [], { at: 'gym' }, () => 45), ev = c.split('BEGIN:VEVENT').slice(1);
  assert.equal(ev.filter((e) => e.includes('RRULE')).length, 4);
  assert.match(ev.find((e) => e.includes('BYDAY=MO')), /DTSTART:20261221T091500\r\nDTEND:20261221T100000[^]*SUMMARY:EasyFit: Walking\\, 20 min/);
  assert.match(ev.find((e) => e.includes('BYDAY=TU')), /EXDATE:20261229T073000/);
  const single = ev.filter((e) => !e.includes('RRULE')); assert.equal(single.length, 1);
  assert.match(single[0], /DTSTART:20261230T073000[^]*Lower body A/);
  assert.ok(!P.calendar(P.setDay(S(), T, [{ k: 'own', id: 'w1', t: '10:00' }], true, T), at(T), [{ id: 'w1', name: 'A\r\nEND:VEVENT', items: [] }], {}, () => 0).includes('A\r\nEND'));
});

// ---- What can start today ----
const st = (log, more) => ({ log, lift: {}, hurt: {}, ...more }), state = (h, log, d = T, more) => P.dayState(h, st(log, more), at(d));
test('more than one session a day, only without limits', () => {
  const l = [{ date: T, items: [], ask: false }];
  assert.equal(state(person(), l), 'plan');
  assert.equal(state(person(), [{ ...l[0], bad: true }]), 'done');
  assert.equal(state(knee, l), 'done');
  assert.equal(state(person(), [{ ...l[0], lim: true }]), 'done'); // changing the check-up does not open a second session
  assert.equal(state(knee, [{ date: P.plus(T, -1), ask: true, next: 'same', nextOn: T }]), 'rest');
  assert.equal(state(person(), [{ date: P.plus(T, -1) }]), 'plan');
});
test('a stretching session after it does not hide the question or the bad workouts', () => {
  const y = P.plus(T, -1), l = [{ date: y, ask: true, items: [] }, { date: y, kind: 'stretch', ask: false, items: [] }];
  assert.equal(state(person(), l), 'next');
  assert.equal(P.waiting(l, T).length, 1);
  const bad = [{ date: '2026-12-10', bad: true }, { date: '2026-12-12', bad: true }, ...[13, 14, 15].map((d) => ({ date: '2026-12-' + d, kind: 'stretch' }))];
  assert.equal(state(person(), bad), 'physio');
  assert.equal(state(person(), bad, T, { physio: '2026-12-16' }), 'plan');
});
test('stop signs and pain questions close everything', () => {
  assert.equal(state(person({ stops: ['chest'] }), []), 'stop');
  assert.equal(state(person({ pain: 'yes', pains: [{ area: 'back', score: 3 }] }), []), 'pain');
  assert.equal(state(person({ surgery: '' }), []), 'todo');
});
test('my own workout: blocked exercises stay in the list with a reason, but cannot start', () => {
  const w = { id: 'w1', name: 'Mine', items: [{ id: 'leg-press', sets: 5, reps: 5, rest: 30 }, { id: 'chest-press', sets: 9, reps: 3, rest: 10 }, { id: 'run', mins: 60 }, { id: 'db-curl', sets: 2, reps: 8, rest: 60 }] };
  const o = P.own(w, knee, lim, st([]), at(T), { at: 'gym' });
  assert.deepEqual(o.all.map((i) => !!i.no), [true, false, true, false]);
  assert.deepEqual(o.items.map((i) => i.id), ['chest-press', 'db-curl']);
  assert.ok(o.items[0].sets <= 3 && +o.items[0].reps >= 10 && o.items[0].rest >= 90); // limits keep their rhythm
  const f = P.own(w, person(), free, st([]), at(T), { at: 'home', gear: [] });
  assert.deepEqual(f.all.map((i) => i.no || ''), ['This needs the gym', 'This needs the gym', '', 'You said you don’t have this at home']);
  assert.equal(P.own(w, person(), free, st([]), at(T), { at: 'gym' }).items[0].sets, 5);
});
test('less time: the warm-up and the first exercises stay, 3 at least', () => {
  const b = P.build('Upper body A', person(), free, st([]), at(T)), s = P.shorter(b.items, 20);
  assert.deepEqual(s, b.items.slice(0, 4));
  assert.ok(P.minutes(P.shorter(b.items, 45)) <= 45);
});
