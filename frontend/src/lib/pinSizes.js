// Phase 26: the Pinterest look. Each card gets its own picture height, picked by its id,
// so the same card always has the same height (height / width of the picture).
const RATIOS = [1.3, 0.95, 1.55, 1.15, 0.8, 1.4, 1.05, 1.7];

export function pinRatio(id) {
  return RATIOS[Math.abs(Number(id) || 0) % RATIOS.length];
}
