import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createPuzzle, derive, reduce } from '../engine.js';

const rotate = value => ({ type: 'rotate', value });
const light = value => ({ type: 'light', value });
const shutter = { type: 'shutter' };
const reset = { type: 'reset' };

test('shared exposure sequence', () => {
  const url = new URL('../fixtures/exposure.json', import.meta.url);
  let state = createPuzzle();
  for (const { action, expect } of JSON.parse(readFileSync(url, 'utf8'))) {
    state = reduce(state, action);
    const view = derive(state);
    for (const [key, value] of Object.entries(expect)) {
      assert.equal(view[key], value, JSON.stringify({ action, key, view }));
    }
  }
});

test('all 64 settings give distinct shadow pairs and exactly one reveal', () => {
  const pairs = new Set();
  const solutions = [];
  for (let r = 0; r < 8; r++) {
    for (let l = 0; l < 8; l++) {
      const state = [rotate(r), light(l)].reduce(reduce, createPuzzle());
      const view = derive(state);
      assert.deepEqual(view, {
        rotation: r, light: l, dayTarget: 5, nightTarget: 4,
        dayShadow: (r + l) % 8, nightShadow: (2 * r + 8 - l) % 8,
        aligned: r === 3 && l === 2, revealed: false,
      });
      pairs.add([view.dayShadow, view.nightShadow].join(','));
      const shot = reduce(state, shutter);
      if (shot.revealed) solutions.push([r, l]);
      else assert.equal(shot, state);
    }
  }
  assert.equal(pairs.size, 64);
  assert.deepEqual(solutions, [[3, 2]]);
});

test('absolute controls commute, preserve inputs and ignore invalid actions', () => {
  const start = createPuzzle();
  const state = [rotate(1), rotate(7), light(6)].reduce(reduce, start);
  assert.deepEqual(state, [light(6), rotate(7)].reduce(reduce, start));
  assert.deepEqual(start, { rotation: 0, light: 0, revealed: false });
  assert.ok(Object.isFrozen(state));
  derive(state).light = 1;
  assert.equal(state.light, 6);
  for (const value of [-1, 8, 1.5, NaN, Infinity, '3', true, null, undefined]) {
    assert.equal(reduce(state, rotate(value)), state);
    assert.equal(reduce(state, light(value)), state);
  }
  for (const action of [null, undefined, {}, { type: 'move', value: 1 }, rotate(7), light(6)]) {
    assert.equal(reduce(state, action), state);
  }
  assert.deepEqual(reduce(state, reset), start);
});

test('moving away cancels alignment and only reset unlocks the photograph', () => {
  const ready = [light(2), rotate(3)].reduce(reduce, createPuzzle());
  assert.equal(reduce(reduce(ready, light(1)), shutter).revealed, false);
  const shot = reduce(ready, shutter);
  assert.equal(ready.revealed, false);
  assert.ok(Object.isFrozen(shot));
  for (const action of [light(0), rotate(0), shutter]) {
    assert.equal(reduce(shot, action), shot);
  }
  assert.deepEqual(reduce(shot, reset), createPuzzle());
});
