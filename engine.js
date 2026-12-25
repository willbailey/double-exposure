export function createPuzzle() {
  return Object.freeze({ rotation: 0, light: 0, revealed: false });
}

export function derive({ rotation, light, revealed }) {
  // The light sweeps opposite ways. At night the sculpture turns twice as fast.
  const dayShadow = (rotation + light) % 8;
  const nightShadow = (2 * rotation - light + 8) % 8;
  const dayTarget = 5;
  const nightTarget = 4;
  return {
    rotation, light, dayShadow, nightShadow, dayTarget, nightTarget,
    aligned: dayShadow === dayTarget && nightShadow === nightTarget,
    revealed,
  };
}

export function reduce(state, action) {
  const { type, value } = action ?? {};
  if (type === 'reset') return createPuzzle();
  if (state.revealed) return state;

  if (type === 'shutter' && derive(state).aligned) {
    return Object.freeze({ ...state, revealed: true });
  }
  if (!Number.isInteger(value) || value < 0 || value > 7) return state;
  if (type === 'rotate' && value !== state.rotation) {
    return Object.freeze({ ...state, rotation: value });
  }
  if (type === 'light' && value !== state.light) {
    return Object.freeze({ ...state, light: value });
  }
  return state;
}
