# Shadow Courier engine

Use a browser module relative to this folder. There are no dependencies, timers,
network calls or global game state. Keep the state returned by the reducer.
Treat state and view data as read-only because they share nested objects.

```js
import { createLevel, reduce, derive } from './engine.js';

let state = createLevel(0);
render(derive(state));

function dispatch(action) {
  const next = reduce(state, action);
  if (next === state) return;
  state = next;
  render(derive(state));
}
```

[initial.json](initial.json) is the complete first-frame snapshot, checked by
the tests. The board dimensions vary by room. Size the board from the view.
Coordinates start at the upper left, with x increasing right and y down.

## Render from derive(state)

- `width`, `height` and `cells[y][x]` describe immutable terrain. Each cell
  is `floor`, `wall` or `void`. Draw `bridges` as a separate layer of unique
  {x,y} points on void. Replace the whole layer after each turn.
- `lamps` contain {id,x,y,dir,length}. Direction N/E/S/W indicates the
  **shadow**. Point the light the opposite way. Rays count every step, pass
  through floor, and stop before walls or outside the board. Lamps occupy
  floor and block walking. Overlapping shadows remain walkable until the last
  supporting ray moves.
- Draw `player`, `exit` and non-null `key` at their {x,y} positions.
  Walking onto the key sets `hasKey` and clears `key`. The exit is walkable
  at all times. Only entering with the key sets `won`.
- Show `title`, `levelIndex + 1` of `levelCount`, and optionally `moves`.
  A successful step or quarter-turn costs one action. No time limit.
- `validMoves` lists legal step directions in clockwise order starting north.
  `legalLamps` lists IDs in reach. Both arrays empty on victory.

## Input

| Action | Effect |
| --- | --- |
| `{type:'move', dir:'E'}` | Step one tile in N, E, S or W. |
| `{type:'rotate', lampId:'A', delta:1}` | Turn clockwise 90°. Use -1 for counterclockwise. Only orthogonally adjacent floor permits a turn. No turns from bridges. |
| `{type:'reset'}` | Restart this room immediately, including after victory. |
| `{type:'next'}` | Advance after victory unless already in the final room. |

Illegal actions preserve identity and move count. Use `createLevel(0)` for
full replay. Invalid level indices throw RangeError. Clear pending animation
and held input on restart. Avoid queuing steps through a scene transition.

## Verification

Run `node --test` from the repository root with Node 24, or run
`node --test shadow-courier/engine.test.mjs` for this game only.
For UI testing, load [replays.json](replays.json) in a test harness, start
each zero-based index and dispatch its actions one at a time. Render the
derived view after every action. The final frame must show victory. Keep
these solution fixtures out of player-facing screens.

The deterministic breadth-first search in solver.mjs ignores only the action
counter within a room. Tests compare shortest routes, check every reachable
step and turn, and traverse edges backwards from wins to detect stranded
positions. A separate search minimizes turns with walking free.
