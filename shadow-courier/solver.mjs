import { createLevel, derive, reduce } from './engine.js';

// Move count has no effect on future options. A collected key stays collected.
export function signature(s) {
  return [s.player.x, s.player.y, s.hasKey, ...s.lamps.map(l => l.dir)].join(',');
}

export function search(index, allow = () => true) {
  const initial = createLevel(index);
  const queue = [initial];
  const parents = new Map([[signature(initial), null]]);
  let goal;
  for (const state of queue) {
    if (state.won) goal ??= state;
    const { validMoves, legalLamps } = derive(state);
    const choices = validMoves.map(dir => ({ type: 'move', dir }));
    for (const lampId of legalLamps) {
      for (const delta of [1, -1]) choices.push({ type: 'rotate', lampId, delta });
    }
    for (const action of choices) {
      const next = reduce(state, action);
      const id = signature(next);
      if (!parents.has(id) && allow(next, action, state)) {
        parents.set(id, { state, action });
        queue.push(next);
      }
    }
  }
  if (!goal) return { states: queue, path: null };
  const path = [];
  for (let node = parents.get(signature(goal)); node; node = parents.get(signature(node.state))) {
    path.push(node.action);
  }
  return { states: queue, path: path.reverse() };
}
