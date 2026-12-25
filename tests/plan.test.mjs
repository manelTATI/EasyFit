// Safety rules, checked with invented people. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';

const P = globalThis.EasyPlan;
const NOW = new Date('2026-12-22T12:00:00');
const ago = (days) => new Date(NOW - days * 86400000).toISOString().slice(0, 10);
const person = (more = {}) => ({ weight: 78, height: 175, age: 30, exp: 'some', goal: 'build', picks: [], stopsAnswered: true, stops: [], surgery: 'no', pain: 'no', ...more });
const surgery = (area, days, cleared) => person({ surgery: 'yes', surgeries: [{ area, date: days == null ? '' : ago(days), cleared }] });
const pain = (area, score) => person({ pain: 'yes', pains: [{ area, score }] });
const ROUTINES = [...P.routineNames(4), ...P.routineNames(2)];
const plans = (h, st) => { const c = P.check(h, NOW); return ROUTINES.map((r) => P.build(r, h, c, st, NOW)); };
const ids = (h, st) => [...new Set(plans(h, st).flatMap((p) => p.items.map((i) => i.id)))];

test('every exercise has valid labels and a full tutorial', () => {
  for (const e of P.EX) {
    for (const [a, n] of Object.entries(e.load)) assert.ok(P.AREAS[a] && n >= 1 && n <= 3, `${e.id} ${a}`);
    for (const m of e.moves) assert.ok(P.MOVES[m], `${e.id} ${m}`);
    assert.equal(e.setup.length, 3);
    assert.equal(e.steps.length, 3);
    assert.ok(e.about && e.mistake);
  }
});

test('no plan before the health questions are answered', () => {
  assert.equal(P.check(person({ surgery: '' }), NOW).status, 'todo');
  assert.equal(P.check(person({ stopsAnswered: false }), NOW).status, 'todo');
  assert.equal(P.check(surgery('knee', 400, ''), NOW).status, 'todo');
  for (const p of plans(person({ pain: '' }))) assert.equal(p.items.length, 0);
});

test('a healthy person gets full workouts between 5 and 15 kg', () => {
  assert.equal(P.check(person(), NOW).status, 'ok');
  for (const p of plans(person())) {
    assert.ok(p.items.length >= 6, p.name);
    assert.ok(p.mins >= 25 && p.mins <= 80, `${p.name} ${p.mins}`);
    for (const i of p.items) if (i.kg) assert.ok(i.kg >= 5 && i.kg <= 15);
  }
});

test('stop signs, strong pain, under 16 and unknown areas give no workout', () => {
  const cases = [...Object.keys(P.STOPS).map((s) => person({ stops: [s] })), pain('knee', 7), pain('back', 10), pain('chest', 1), pain('other', 2), person({ age: 15 }), surgery('other', 2000, 'yes')];
  for (const h of cases) {
    const c = P.check(h, NOW);
    assert.equal(c.status, 'stop');
    assert.ok(c.why.length && c.ask.length);
    assert.equal(ids(h).length, 0);
    assert.equal(P.safe(c).length, 0);
  }
});

test('surgery that is recent or not cleared', () => {
  for (const area of ['knee', 'shoulder', 'hip', 'ankle', 'wrist']) {
    assert.equal(P.check(surgery(area, 30, 'no'), NOW).status, 'stop');
    assert.equal(P.check(surgery(area, null, 'unsure'), NOW).status, 'stop');
    for (const [d, ok] of [[30, 'yes'], [400, 'no'], [400, 'unsure'], [null, 'yes'], [-20, 'yes']]) for (const id of ids(surgery(area, d, ok))) assert.ok(!P.BY[id].load[area], `${area} ${d} ${ok}: ${id}`);
  }
  assert.equal(P.check(surgery('back', 100, 'yes'), NOW).status, 'stop');
  assert.equal(P.check(surgery('back', null, 'yes'), NOW).status, 'stop');
  for (const area of ['back', 'belly', 'chest']) assert.equal(P.check(surgery(area, 1000, 'no'), NOW).status, 'stop');
});

test('knee surgery 6 months ago, cleared: only gentle work for the knee', () => {
  const got = ids(surgery('knee', 180, 'yes'));
  for (const bad of ['leg-press', 'leg-extension', 'leg-curl', 'bird-dog', 'elliptical']) assert.ok(!got.includes(bad), bad);
  assert.ok(got.includes('chest-press') && got.includes('bike') | got.includes('walk'));
});

test('shoulder pain: nothing above the head', () => {
  for (const n of [1, 3, 5]) {
    const got = ids(pain('shoulder', n));
    for (const bad of ['shoulder-press', 'lat-pulldown', 'chest-fly']) assert.ok(!got.includes(bad), `${n} ${bad}`);
    assert.ok(got.length >= 5);
  }
});

test('back pain: a back-friendly plan with light weights', () => {
  const got = ids(pain('back', 5));
  for (const bad of ['seated-row', 'leg-press', 'shoulder-press', 'pallof-press']) assert.ok(!got.includes(bad), bad);
  for (const p of plans(pain('back', 5))) for (const i of p.items) { assert.ok(i.sets <= 2); if (i.kg && i.gentle) assert.equal(i.kg, 5); }
});

test('every area, every pain score, every surgery age: no exercise goes over the limit, in the plan or in swaps', () => {
  for (const area of Object.keys(P.AREAS)) for (const second of Object.keys(P.AREAS)) for (const score of [0, 2, 3, 4, 6, 7, 10]) for (const d of [null, 10, 89, 90, 182, 183, 364, 365, 3000]) for (const cleared of ['yes', 'no', 'unsure']) {
    const h = person({ surgery: 'yes', surgeries: [{ area, date: d == null ? '' : ago(d), cleared }], pain: 'yes', pains: [{ area: second, score }] });
    const c = P.check(h, NOW);
    assert.notEqual(c.status, 'ok');
    const shown = [...ids(h, { lift: { 'chest-press': 90, 'leg-press': 90 } }), ...P.EX.flatMap((e) => P.swaps(e.id, c, {}, [], NOW))];
    if (c.status === 'stop') assert.equal(shown.length, 0);
    for (const id of shown) for (const a in c.caps) assert.ok((P.BY[id].load[a] || 0) <= c.caps[a], `${area} ${second} ${score} ${d} ${cleared}: ${id}`);
  }
});

test('the report wins: movements to avoid and the heaviest weight', () => {
  for (const m of Object.keys(P.MOVES)) for (const id of ids(person({ report: { avoid: [m] } }))) assert.ok(!P.BY[id].moves.includes(m), `${m}: ${id}`);
  const h = person({ limitKg: 40, report: { avoid: [], maxKg: 7 } });
  for (const p of plans(h, { lift: { 'chest-press': 30 } })) for (const i of p.items) assert.ok(i.kg <= 7);
});

test('too few safe exercises: no plan instead of a bad plan', () => {
  const h = person({ report: { avoid: ['push', 'pull', 'grip', 'floor', 'kneebend', 'hipload', 'ankleload', 'stand'] } });
  for (const p of plans(h)) { assert.equal(p.items.length, 0); assert.ok(p.few); }
});

test('weights go up only when it was easy, and down when it was too much', () => {
  const h = pain('knee', 2), c = P.check(h, NOW), items = [{ id: 'chest-press', kg: 10, sets: 2, done: 2 }];
  const kg = (e) => P.adapt({ items, ...e }, h, c, { lift: {} }).lift['chest-press'];
  assert.equal(kg({ feel: 'easy', pain: 1, next: 'same' }), 12.5);
  assert.equal(kg({ feel: 'good', pain: 1, next: 'same' }), 10);
  assert.equal(kg({ feel: 'hard', pain: 1, next: 'same' }), 7.5);
  assert.equal(kg({ feel: 'easy', pain: 6, next: 'same' }), 7.5);
  assert.equal(kg({ feel: 'easy', pain: 0, next: 'more' }), 7.5);
  const top = [{ id: 'chest-press', kg: 15, sets: 2, done: 2 }];
  assert.equal(P.adapt({ items: top, feel: 'easy', pain: 0, next: 'same' }, h, c, {}).lift['chest-press'], 15);
  assert.ok(P.adapt({ items, feel: 'easy', pain: 6 }, h, c, {}).easier);
});

test('two bad workouts out of three: see a physio', () => {
  const c = P.check(pain('knee', 2), NOW);
  const log = [{ date: '2026-12-01', bad: true }, { date: '2026-12-05' }, { date: '2026-12-08', bad: true }];
  assert.ok(P.needsPhysio(log, c));
  assert.ok(!P.needsPhysio(log, c, '2026-12-09'));
  assert.ok(!P.needsPhysio(log.slice(0, 2), c));
});

test('an exercise that hurt is out for two weeks', () => {
  const c = P.check(person(), NOW);
  assert.ok(P.blocked('chest-press', c, { 'chest-press': ago(3) }, NOW));
  assert.equal(P.blocked('chest-press', c, { 'chest-press': ago(15) }, NOW), '');
});

test('health messages stay on the phone, training messages go to the coach', () => {
  for (const t of ['My knee hurts on the leg press', 'I had surgery last year', "J'ai mal au dos", 'J’ai été opéré du genou', 'mon épaule est douloureuse', 'I have a herniated disc', 'je suis enceinte', 'my shoulder is sore', 'عندي ألم في الركبة', 'I have high blood pressure', 'voici mon bilan']) assert.ok(P.healthTalk(t), t);
  for (const t of ['I have chest pain', 'I almost fainted', "j'ai du mal à respirer", 'douleur dans la poitrine']) assert.ok(P.healthTalk(t).urgent, t);
  for (const t of ['The lat pulldown is busy', 'How heavy should I go?', 'How long should I rest?', 'Combien de séries pour le dos ?', 'what muscles does the seated row work', 'normal pace on the bike?', 'How do I hold the bar?']) assert.equal(P.healthTalk(t), null, t);
  assert.deepEqual(P.healthTalk("J'ai mal au genou").areas, ['knee']);
});

// ---- Home, cardio, stretching ----
const HOME = [[], ['band'], ['band', 'dumbbell']].map((gear) => ({ at: 'home', gear }));
test('58 exercises, and the ones for home need nothing they do not have', () => {
  assert.equal(P.EX.length, 58);
  assert.equal(new Set(P.EX.map((e) => e.id)).size, 58);
  for (const e of P.EX) assert.ok(e.place === 'gym' || e.place === 'both', e.id);
  for (const id of ['leg-press', 'bike', 'elliptical', 'rowing', 'db-curl', 'band-row']) assert.ok(!P.fits(id, HOME[0]), id);
  assert.ok(P.fits('band-row', HOME[1]) && !P.fits('db-curl', HOME[1]) && P.fits('db-curl', HOME[2]) && P.fits('leg-press', { at: 'gym' }));
});
test('home workouts: 20 people with a limit, with any equipment, get 5 safe exercises or more', () => {
  const areas = ['neck', 'shoulder', 'elbow', 'wrist', 'back', 'hip', 'knee', 'ankle', 'belly', 'chest'];
  const people = [...areas.map((a) => surgery(a, 200, 'yes')), ...areas.filter((a) => a !== 'chest').map((a) => pain(a, 5)), surgery('chest', 800, 'yes')];
  assert.equal(people.length, 20);
  for (const h of people) for (const place of HOME) for (const name of ['Home A', 'Home B']) {
    const c = P.check(h, NOW), p = P.build(name, h, c, {}, NOW, place), main = p.items.filter((i) => !i.mins);
    assert.ok(main.length >= 5, `${JSON.stringify(h.surgeries || h.pains)} ${place.gear} ${name}: ${main.length}`);
    for (const i of p.items) { assert.equal(P.blocked(i.id, c, {}, NOW), ''); assert.ok(P.fits(i.id, place), i.id); }
  }
});
test('strength workouts never fill up with stretches or cardio', () => {
  for (const h of [person(), pain('shoulder', 5), surgery('knee', 200, 'yes')]) for (const p of plans(h)) assert.ok(p.items.filter((i) => !i.mins).every((i) => P.strength(P.BY[i.id])));
});
test('dumbbells: steps of 1 kg, and two of them share the limit', () => {
  const h = person({ limitKg: 5 }), c = P.check(h, NOW), at = (id, kg, x = c) => P.item(id, h, x, { lift: { [id]: kg } }).kg;
  assert.equal(at('db-curl', 9), 2); // 5 kg for both hands: 2.5 each, so 2
  assert.equal(at('db-row', 9), 5);
  const low = P.check(person({ report: { avoid: [], maxKg: 1.5 } }), NOW);
  assert.ok(P.blocked('db-curl', low) && !P.blocked('db-row', low) && P.blocked('leg-press', low));
  const up = (feel) => P.adapt({ feel, pain: 0, items: [{ id: 'db-row', kg: 3, sets: 3, done: 3 }] }, h, c, {}).lift['db-row'];
  assert.deepEqual([up('easy'), up('good')], [4, 3]);
});
test('cardio: 20 minutes at most for new people, over 65 and with limits', () => {
  for (const [h, top] of [[person(), 30], [person({ exp: 'new' }), 20], [person({ age: 70 }), 20], [pain('neck', 2), 20]]) {
    const c = P.check(h, NOW);
    assert.equal(P.cardioMins(h, c).slice(-1)[0], top);
    assert.equal(P.cardio('walk', 60, h, c, {}, NOW).items[0].mins, top);
  }
  const knee = surgery('knee', 200, 'yes');
  assert.equal(P.cardio('run', 10, knee, P.check(knee, NOW), {}, NOW).items.length, 0);
  assert.equal(P.cardio('bike', 10, person(), P.check(person(), NOW), {}, NOW, HOME[0]).items.length, 0);
});
test('stretching: about 10 and 6 minutes, only what is safe, and it never changes the weights', () => {
  const c = P.check(person(), NOW), mins = Object.keys(P.STRETCH).map((n) => P.stretch(n, person(), c, {}, NOW).mins);
  assert.deepEqual(mins, [10, 6, 6]);
  const h = surgery('knee', 200, 'yes'), k = P.check(h, NOW);
  for (const n of Object.keys(P.STRETCH)) for (const i of P.stretch(n, h, k, {}, NOW).items) assert.equal(P.blocked(i.id, k, {}, NOW), '');
  assert.equal(P.stretch('Full body stretch', person({ stops: ['chest'] }), P.check(person({ stops: ['chest'] }), NOW), {}).items.length, 0);
  assert.deepEqual(P.adapt({ kind: 'stretch', feel: 'easy', pain: 0, items: [] }, h, k, { lift: { 'leg-press': 10 }, easier: true }), { lift: { 'leg-press': 10 }, easier: true });
});
