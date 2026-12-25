// My own weights: the limits always win, and what the chat understands. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import '../plan.js';

const P = globalThis.EasyPlan, now = new Date(2026, 11, 21, 12);
const person = (more = {}) => ({ weight: 78, height: 175, age: 30, exp: 'some', goal: 'build', picks: [], limitKg: 40, stopsAnswered: true, stops: [], surgery: 'no', pain: 'no', ...more });
const c = (h) => P.check(h, now), st = (more = {}) => ({ lift: {}, log: [], hurt: {}, ...more });
const log = (id, kg, more) => ({ date: '2026-12-10', feel: 'good', items: [{ id, kg, sets: 2, done: 2 }], ...more });

test('my own limit, the report, and two dumbbells', () => {
  const me = c(person({ limitKg: 15 })), rep = c(person({ report: { avoid: [], maxKg: 10 } }));
  assert.deepEqual(P.limit('leg-press', me, st()), { max: 15, by: 'mine' });
  assert.deepEqual(P.limit('leg-press', rep, st()), { max: 10, by: 'report' });
  assert.deepEqual(P.limit('leg-press', c(person({ limitKg: 5, report: { avoid: [], maxKg: 10 } })), st()), { max: 5, by: 'mine' });
  assert.equal(P.limit('db-curl', me, st()).max, 7.5); // 15 kg for both hands together
  assert.equal(P.limit('db-row', me, st()).max, 15);
  assert.equal(P.limitText(P.limit('leg-press', me, st()), P.BY['leg-press']), 'Your limit is 15 kg. You can change it in your check-up.');
  assert.match(P.limitText(P.limit('leg-press', rep, st()), P.BY['leg-press']), /from your report/);
});
test('typed weights: 7 and 12,5 are fine, above the limit is not', () => {
  const me = c(person({ limitKg: 15 }));
  assert.equal(P.setKg('leg-press', '7', me, st()).kg, 7);
  assert.equal(P.setKg('leg-press', '12,5', me, st()).kg, 12.5);
  assert.equal(P.setKg('leg-press', '50', me, st()).kg, 15);
  assert.equal(P.setKg('leg-press', '50', me, st()).hit.by, 'mine');
  for (const x of ['', 'abc', '0', '-5']) assert.equal(P.setKg('leg-press', x, me, st()), null);
  assert.equal(P.item('leg-press', person({ limitKg: 15 }), me, st({ lift: { 'leg-press': 99 } })).kg, 15); // an old or changed file
});
test('gentle: one step above the last weight that went well', () => {
  const h = person({ pain: 'yes', pains: [{ area: 'knee', score: 2 }] }), k = c(h), id = P.EX.find((e) => e.kg && P.gentle(e.id, k) && !P.blocked(e.id, k)).id, s = P.stepKg(P.BY[id]);
  const good = st({ log: [log(id, 10), log(id, 20, { bad: true }), log(id, 20, { ask: true }), log(id, 20, { feel: 'hard' })] });
  assert.equal(P.lastGood(id, good.log), 10);
  assert.deepEqual(P.limit(id, k, good), { max: 10 + s, by: 'gentle' });
  assert.equal(P.setKg(id, 40, k, good).kg, 10 + s);
  assert.equal(P.limit(id, k, st()).max, P.item(id, h, k, st()).kg + s);
  assert.equal(P.item(id, h, k, { ...good, lift: { [id]: 35 } }).kg, 10 + s);
});
test('the switch: no rise by itself, but still lighter after too much', () => {
  const h = person(), k = c(h), e = { feel: 'easy', pain: 0, base: 0, items: [{ id: 'leg-press', kg: 10, sets: 2, done: 2 }] };
  assert.equal(P.adapt(e, h, k, st()).lift['leg-press'], 12.5);
  assert.equal(P.adapt(e, h, k, st({ fix: { 'leg-press': true } })).lift['leg-press'], 10);
  assert.equal(P.adapt({ ...e, pain: 8 }, h, k, st({ fix: { 'leg-press': true } })).lift['leg-press'], 7.5);
});
test('weight messages, in English and French', () => {
  const T = (t, now = '', prefer = []) => { const x = P.weightTalk(t, now, prefer); return x && [x.id, x.dir, x.kg].filter((v) => v !== undefined).join(' '); };
  const all = {
    'the leg press is too easy': 'leg-press up', 'Leg press is too heavy for me': 'leg-press down', 'put the leg press at 12 kg': 'leg-press set 12', 'I want more weight on the lat pulldown': 'lat-pulldown up',
    'less weight for the biceps curl': 'biceps-curl down', 'the dumbbell side raise is too light': 'db-side-raise up', 'set chest press to 12.5': 'chest-press set 12.5',
    'la presse à cuisses est trop facile': 'leg-press up', 'mets le leg press à 12,5 kg': 'leg-press set 12.5', 'moins lourd pour le tirage vertical': 'lat-pulldown down', 'le leg extension est trop lourd': 'leg-extension down', 'plus léger pour le curl biceps': 'biceps-curl down', 'augmente le leg press': 'leg-press up'
  };
  for (const t in all) assert.equal(T(t), all[t], t);
  assert.equal(T('less weight for the curl', '', ['chest-press', 'leg-curl']), 'leg-curl down');
  assert.equal(T('put the row at 12 kg', '', ['supported-row']), 'supported-row set 12');
  assert.equal(T('too easy', 'chest-fly'), 'chest-fly up');
  for (const t of ['too easy', 'How heavy should I go?', 'The leg press is busy', 'how do I do the calf raise?', 'can I do 3 sets of 12 on the leg press?', 'the leg press is not too heavy', 'the plank is too easy', 'How long should I rest?']) assert.equal(T(t), null, t);
  assert.ok(P.healthTalk('too heavy, it hurts')); // looked at first: it stays a health message
});
test('the card starts one step away, inside the limits', () => {
  const k = c(person({ limitKg: 15 })), n = (dir, kg, from) => P.newKg({ id: 'leg-press', dir, kg }, from, k, st()).kg;
  assert.deepEqual([n('up', 0, 10), n('up', 0, 15), n('down', 0, 10), n('down', 0, 2.5), n('set', 12, 5), n('set', 80, 5)], [12.5, 15, 7.5, 2.5, 12, 15]);
});
test('the AI\'s last line: read, hidden, only exact names, also while it arrives', () => {
  const r = P.readReply('You can go lighter.\nWEIGHT: Leg press DOWN');
  assert.deepEqual(r, { text: 'You can go lighter.', swap: '', weight: { id: 'leg-press', dir: 'down' } });
  assert.equal(P.readReply('Ok.\nWEIGHT: Super press UP').weight, null);
  assert.equal(P.readReply('Ok.\nWEIGHT: Plank UP').weight, null);
  assert.equal(P.readReply('Try this.\nSWAP: Wall push-up').swap, P.EX.find((e) => e.name === 'Wall push-up').id);
  for (const line of ['SWAP: Wall push-up', 'WEIGHT: Leg press UP']) for (let i = 1; i <= line.length; i++) assert.equal(P.readReply('Try this.\n' + line.slice(0, i)).text, 'Try this.', line.slice(0, i));
  assert.equal(P.readReply('Keep your\nweight on your heels').text, 'Keep your\nweight on your heels');
});
test('no kilos go to the AI', () => {
  for (const t of ['I do 12 kg now', '12,5kg', 'je fais 20 kilos', '30 lbs']) assert.doesNotMatch(P.noKg(t), /\d/);
  assert.equal(P.noKg('3 sets of 12'), '3 sets of 12');
});
