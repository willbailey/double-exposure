import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLevel, derive, reduce } from './engine.js';
import { search, signature } from './solver.mjs';

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const replay = read('replays.json');
const move = dir => ({ type: 'move', dir });
const turn = (lampId, delta) => ({ type: 'rotate', lampId, delta });
const reset = { type: 'reset' };
const next = { type: 'next' };
const offsets = { N: [0,-1], E: [1,0], S: [0,1], W: [-1,0] };
const directions = Object.keys(offsets);
const at = ({ x, y }) => x + ',' + y;

// Independently trace light on a coordinate set, including overlapping rays.
function coverage(v) {
  const lit = new Set();
  for (const lamp of v.lamps) {
    const [dx, dy] = offsets[lamp.dir];
    for (let i = 1; i <= lamp.length; i++) {
      const x = lamp.x + i * dx, y = lamp.y + i * dy;
      const tile = v.cells[y]?.[x];
      if (!tile || tile === 'wall') break;
      if (tile === 'void') lit.add(x + ',' + y);
    }
  }
  return lit;
}

test('initial contract, invalid inputs and immutability', () => {
  const s = createLevel(0);
  assert.deepEqual(derive(s), read('initial.json'));
  assert.equal(s.levelCount, replay.length);
  for (const i of [-1, 3, 1.5, '1', null]) assert.throws(() => createLevel(i), RangeError);
  for (const action of [null, undefined, {}, move('n'), move('W'), move('N'), next,
    turn('B', 1), turn('A', 0), turn('A', 2), turn('A', '1')]) {
    assert.equal(reduce(s, action), s);
  }
  const rotated = reduce(s, turn('A', -1));
  assert.equal(rotated.lamps[0].dir, 'W');
  assert.deepEqual(derive(s), read('initial.json'));
  assert.deepEqual(reduce(rotated, reset), s);
});

test('a bridge adjacent to a lamp never permits rotation', () => {
  const s = reduce(createLevel(0), turn('A', -1));
  const onBridge = { ...s, player: { x: 0, y: 2 } };
  assert.deepEqual(derive(onBridge).bridges, [onBridge.player]);
  assert.deepEqual(derive(onBridge).legalLamps, []);
  assert.equal(reduce(onBridge, turn('A', 1)), onBridge);
});

test('walls truncate rays before void, even when length remains', () => {
  const s = createLevel(0);
  assert.deepEqual(derive(s).bridges, []);
  assert.deepEqual(derive(reduce(s, turn('A', 1))).bridges, [{x:3,y:2}, {x:4,y:2}]);
});

for (const { index, actions } of replay) {
  const { states, path } = search(index);
  test('room ' + index + ' shortest replay, progression and required lamp turns', () => {
    assert.deepEqual(path, actions);
    assert.equal(path.length, [10,20,51][index]);
    let s = createLevel(index);
    const turns = [];
    for (const a of actions) {
      const old = s;
      s = reduce(s, a);
      assert.equal(s.moves, old.moves + 1);
      if (a.type === 'rotate') turns.push(a.lampId + s.lamps.find(l => l.id === a.lampId).dir);
    }
    assert.deepEqual(turns, [['AE'], ['AE','BW','BN','BE'], ['AE','BW','AN','BN','CW','BW']][index]);
    assert.ok(s.won && s.hasKey && s.key === null);
    assert.deepEqual(s.player, s.exit);
    assert.equal(reduce(s, move('W')), s);
    assert.equal(reduce(s, turn('A', 1)), s);
    assert.deepEqual(reduce(s, reset), createLevel(index));
    if (index + 1 < s.levelCount) assert.deepEqual(reduce(s, next), createLevel(index + 1));
    else assert.equal(reduce(s, next), s);
    for (const lamp of s.lamps) {
      const without = search(index, (_, a) => a.lampId !== lamp.id);
      assert.equal(without.path, null);
    }
    // The last room needs a handoff, even if taking a longer route.
    if (index === 2) {
      for (const [id, dir] of [['A','N'], ['B','W'], ['B','N'], ['C','W']]) {
        assert.equal(search(index, v => !v.lamps.some(l => l.id === id && l.dir === dir)).path, null);
      }
    }
  });

  test('room ' + index + ' every reachable state and action, no dead ends', () => {
    const incoming = new Map(states.map(s => [signature(s), []]));
    const winners = [];
    let lockedExit = false;
    for (const s of states) {
      const before = structuredClone(s);
      const v = derive(s);
      const bridges = coverage(v);
      assert.equal(v.bridges.length, bridges.size);
      assert.deepEqual(new Set(v.bridges.map(at)), bridges);
      const { x, y } = v.player;
      const solid = v.cells[y][x] === 'floor';
      assert.ok(solid || bridges.has(at(v.player)));
      assert.ok(!v.lamps.some(l => at(l) === at(v.player)));
      assert.equal(v.key === null, v.hasKey);
      assert.equal(v.won, v.hasKey && at(v.player) === at(v.exit));
      if (v.won) winners.push(signature(s));
      if (!v.hasKey && at(v.player) === at(v.exit)) lockedExit = true;
      if (!v.won) assert.equal(reduce(s, next), s);
      const moves = [], lamps = [];
      function edge(a, expected) {
        const result = reduce(s, a);
        if (!expected) return assert.equal(result, s);
        assert.deepEqual(result, { ...s, ...expected, moves: s.moves + 1 });
        incoming.get(signature(result)).push(signature(s));
      }
      for (const [dir, [dx,dy]] of Object.entries(offsets)) {
        const player = { x: x+dx, y: y+dy };
        const passable = v.cells[player.y]?.[player.x] === 'floor' || bridges.has(at(player));
        const valid = !v.won && passable && !v.lamps.some(l => at(l) === at(player));
        if (valid) moves.push(dir);
        const hasKey = v.hasKey || at(player) === at(v.key);
        edge(move(dir), valid && { player, hasKey, key: hasKey ? null : v.key,
          won: hasKey && at(player) === at(v.exit) });
      }
      for (const l of v.lamps) {
        const allowed = !v.won && solid && Math.abs(x-l.x)+Math.abs(y-l.y) === 1;
        if (allowed) lamps.push(l.id);
        for (const delta of [-1,1]) {
          const dir = directions[(directions.indexOf(l.dir)+4+delta)%4];
          edge(turn(l.id, delta), allowed && {
            lamps: v.lamps.map(other => other === l ? { ...l, dir } : other),
          });
        }
      }
      assert.deepEqual(v.validMoves, moves);
      assert.deepEqual(v.legalLamps, lamps);
      assert.deepEqual(s, before);
    }
    assert.ok(lockedExit);
    const solvable = new Set(winners);
    for (const id of solvable) for (const from of incoming.get(id)) solvable.add(from);
    assert.equal(solvable.size, states.length);
  });
}

// Count turns only. Flood-fill each walking region before trying the next turn.
function fewestTurns(index) {
  let frontier = [createLevel(index)];
  const visited = new Set();
  for (let turns = 0; frontier.length; turns++) {
    const later = [];
    for (const s of frontier) {
      if (s.won) return turns;
      if (visited.has(signature(s))) continue;
      visited.add(signature(s));
      const v = derive(s);
      for (const dir of v.validMoves) frontier.push(reduce(s, move(dir)));
      for (const id of v.legalLamps) {
        for (const delta of [1,-1]) later.push(reduce(s, turn(id, delta)));
      }
    }
    frontier = later;
  }
  return Infinity;
}

test('longer walks cannot bypass the required turns', () => {
  assert.deepEqual([0,1,2].map(fewestTurns), [1,4,6]);
});
