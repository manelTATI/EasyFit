// The page itself: no two functions or actions with the same name (the last one silently wins, and another screen breaks). Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const twice = (l) => l.filter((x, i) => l.indexOf(x) !== i);
test('every function in the page has its own name', () => {
  const names = [...html.matchAll(/^  function (\w+)\(/gm)].map((m) => m[1]);
  assert.ok(names.length > 100); assert.deepEqual(twice(names), []);
});
test('no variable of the page has the name of a function', () => {
  const names = new Set([...html.matchAll(/^  function (\w+)\(/gm)].map((m) => m[1]));
  // A string can hold a comma and '=': only names at the start of a declaration, or after a value, count.
  const vars = [...html.matchAll(/^  var (.+)$/gm)].flatMap((m) => [...m[1].replace(/'[^']*'/g, '').matchAll(/(?:^|, )(\w+)(?= =|,|;)/g)].map((x) => x[1]));
  assert.ok(vars.length > 30); assert.deepEqual(vars.filter((v) => names.has(v)), []);
});
test('every button has an action', () => {
  const acts = new Set([...html.slice(html.indexOf('  var actions = {')).matchAll(/(?:^    |\}, )(\w+): function/gm)].map((m) => m[1]));
  assert.deepEqual([...new Set([...html.matchAll(/data-act="(\w+)"/g)].map((m) => m[1]))].filter((a) => !acts.has(a)), []);
});
