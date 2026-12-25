// . floor, ~ void, # wall. Lettered fixtures stand on floor.
const rooms = [
  {
    title: 'First Light',
    map: [
      '~~~~~~~',
      '~#~~~K.',
      '~A.~~..',
      '~S.~~.X',
      '~~~~~~~',
    ],
    lamps: [['A', 'N', 4]],
  },
  {
    title: 'The Junction',
    map: [
      '~~~~.K~~~',
      '~~~~~.~~~',
      '~~~~~~~~~',
      '~#~~...~.',
      '~A.~.B.~X',
      '~S.~~#~~~',
      '~~~~~~~~~',
    ],
    lamps: [['A', 'N', 3], ['B', 'S', 3]],
  },
  {
    title: 'The Long Way Home',
    map: [
      '~~~~~~~~~',
      '~~~~~~#~~',
      '~~~~~~.C~',
      '~~~~~~..~',
      '~K~~~~~~~',
      '~#~~~~..~',
      'X.A.~~.B~',
      '~.S.~~.#~',
      '~~~~~~~~~',
    ],
    lamps: [['A', 'S', 4], ['B', 'S', 4], ['C', 'N', 5]],
  },
];

const dirs = ['N', 'E', 'S', 'W'];
const steps = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const same = (a, b) => a.x === b.x && a.y === b.y;

function step(point, dir) {
  const [dx, dy] = steps[dirs.indexOf(dir)];
  return { x: point.x + dx, y: point.y + dy };
}

export function createLevel(index = 0) {
  if (!Number.isInteger(index) || !rooms[index]) throw new RangeError('Unknown level');
  const { map, lamps, title } = rooms[index];
  const at = symbol => {
    const y = map.findIndex(row => row.includes(symbol));
    return { x: map[y].indexOf(symbol), y };
  };
  return {
    levelIndex: index, levelCount: rooms.length, title,
    width: map[0].length, height: map.length,
    cells: map.map(row => Array.from(row, c => c === '~' ? 'void' : c === '#' ? 'wall' : 'floor')),
    player: at('S'), key: at('K'), exit: at('X'),
    lamps: lamps.map(([id, dir, length]) => ({ id, ...at(id), dir, length })),
    hasKey: false, moves: 0, won: false,
  };
}

function cast({ lamps, cells }) {
  const bridges = [];
  for (const lamp of lamps) {
    let point = lamp;
    for (let i = 0; i < lamp.length; i++) {
      point = step(point, lamp.dir);
      const tile = cells[point.y]?.[point.x];
      if (!tile || tile === 'wall') break;
      if (tile === 'void' && !bridges.some(b => same(b, point))) bridges.push(point);
    }
  }
  return bridges;
}

export function derive(state) {
  const { player, cells, lamps, won } = state;
  const bridges = cast(state);
  const validMoves = won ? [] : dirs.filter(dir => {
    const to = step(player, dir);
    if (lamps.some(lamp => same(lamp, to))) return false;
    return cells[to.y]?.[to.x] === 'floor' || bridges.some(b => same(b, to));
  });
  // Turns change only void tiles. A player on adjacent floor is always safe.
  const legalLamps = won || cells[player.y][player.x] !== 'floor' ? [] :
    lamps.filter(l => Math.abs(player.x - l.x) + Math.abs(player.y - l.y) === 1)
      .map(l => l.id);
  return { ...state, bridges, legalLamps, validMoves };
}

export function reduce(state, action) {
  const { type, dir, lampId, delta } = action ?? {};
  if (type === 'reset') return createLevel(state.levelIndex);
  if (type === 'next' && state.won && state.levelIndex + 1 < rooms.length) {
    return createLevel(state.levelIndex + 1);
  }
  if (state.won) return state;

  if (type === 'move' && derive(state).validMoves.includes(dir)) {
    const player = step(state.player, dir);
    const hasKey = state.hasKey || same(player, state.key);
    return {
      ...state, player, hasKey, key: hasKey ? null : state.key,
      won: hasKey && same(player, state.exit), moves: state.moves + 1,
    };
  }
  if (type === 'rotate' && (delta === 1 || delta === -1) &&
      derive(state).legalLamps.includes(lampId)) {
    const lamps = state.lamps.map(l => l.id !== lampId ? l : {
      ...l, dir: dirs[(dirs.indexOf(l.dir) + delta + 4) % 4],
    });
    return { ...state, lamps, moves: state.moves + 1 };
  }
  return state;
}
