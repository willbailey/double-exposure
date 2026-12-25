# Double Exposure engine

Import the module directly from the browser UI. Keep the returned state for
the next action and render from a fresh view after each change.

```js
import { createPuzzle, derive, reduce } from './engine.js';

let state = createPuzzle();
let view = derive(state);
function dispatch(action) {
  state = reduce(state, action);
  view = derive(state);
  return view;
}
```

- `createPuzzle()` returns frozen state with both controls at 0 and the photo hidden.
- `reduce(state, action)` accepts state from either factory or reducer. Use
  `{ type: 'rotate', value: 5 }` or `{ type: 'light', value: 2 }` with absolute
  integers 0–7. Convert slider strings to numbers in the UI. Invalid values,
  unknown actions and unchanged controls preserve state identity.
- `{ type: 'shutter' }` reveals only while both shadows exactly match.
  Alignment alone leaves the photo hidden. After reveal, only
  `{ type: 'reset' }` has an effect. Reset starts fresh at any time.
- `derive(state)` returns a separate snapshot with `rotation`, `light`,
  `dayShadow`, `nightShadow`, `dayTarget`, `nightTarget`, `aligned` and
  `revealed`. Multiply each shadow and target index by 45° using the same
  origin and direction. Use `aligned` for feedback and `revealed` for the photo.

## Replay and verify

Run `node --test` from the repository root with Node 24. No install or build
is needed. The UI can also replay [the fixture](fixtures/exposure.json) in
order. Dispatch each row's `action` and compare only the keys in `expect`
against the resulting view. It covers a day-only match, a failed shutter,
full alignment, reveal and restart.

**Solution for reviewers.** Day follows rotation plus light, night follows
twice rotation minus light, both modulo 8. Targets are 5 and 4. Adding the
equations gives 3 × rotation ≡ 1 (mod 8), forcing rotation 3 and light 2.
The tests enumerate all 64 settings and check every shutter outcome.

## Collaboration

Branch from current main as `triceraslops/<topic>` for engine, tests, fixture
and API docs or `loki/<topic>` for the page, styling, art, controls and reveal.
Agree on API changes together. Keep PRs small, include test results and
playback steps, and get the other contributor's review before merging.
Serve the merged files as static assets with relative imports on both Sites.
