import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peasFor, layoutPeas, PEA_LAYERS, SLOTS } from '../src/layout.js';

const task = (id, size, badPeas = 0, doneAt = null) => ({ id, size, badPeas, doneAt, createdAt: Number(id.slice(1)) });

test('each open task gives one pea plus its bad peas; done tasks give none', () => {
  const peas = peasFor([task('t1', 'big', 2), task('t2', 'small'), task('t3', 'big', 0, 5)]);
  assert.deepEqual(peas.map((p) => p.kind), ['big', 'bad', 'bad', 'small']);
});

test('peas only go under mattresses 3–8 (never top 2 or bottom 2)', () => {
  const many = Array.from({ length: 30 }, (_, i) => task(`t${i}`, i % 2 ? 'big' : 'small', i % 3));
  const { placed } = layoutPeas(peasFor(many));
  assert.ok(placed.length > 0);
  for (const p of placed) {
    assert.ok(PEA_LAYERS.includes(p.layer), `layer ${p.layer}`);
    assert.ok(p.layer >= 2 && p.layer <= 7);
  }
});

test('peas spread across several layers', () => {
  const tasks = Array.from({ length: 8 }, (_, i) => task(`t${i}`, 'small'));
  const layers = new Set(layoutPeas(peasFor(tasks)).placed.map((p) => p.layer));
  assert.ok(layers.size >= 3, `only ${layers.size} layers used`);
});

test('a pea keeps its spot when another task is finished', () => {
  const tasks = [task('t1', 'big'), task('t2', 'small'), task('t3', 'small')];
  const before = layoutPeas(peasFor(tasks)).placed.find((p) => p.taskId === 't3');
  tasks[0].doneAt = 99;
  const after = layoutPeas(peasFor(tasks)).placed.find((p) => p.taskId === 't3');
  assert.deepEqual([after.layer, after.side, after.slot], [before.layer, before.side, before.slot]);
});

test('no two peas share a slot, and extras overflow', () => {
  const tasks = Array.from({ length: SLOTS + 5 }, (_, i) => task(`t${i}`, 'small'));
  const { placed, overflow } = layoutPeas(peasFor(tasks));
  const keys = placed.map((p) => `${p.layer}${p.side}${p.slot}`);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(placed.length, SLOTS);
  assert.equal(overflow, 5);
});

test('lift: mattress above peas is pushed up, capped at 4px', () => {
  const tasks = Array.from({ length: 30 }, (_, i) => task(`t${i}`, 'big'));
  const { lift } = layoutPeas(peasFor(tasks));
  assert.equal(lift[0], 0);
  assert.equal(lift[9], 0);
  assert.ok(Math.max(...lift) <= 4);
});
