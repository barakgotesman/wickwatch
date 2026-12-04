/**
 * Seeded RNG (mulberry32). State is a single uint32 so it can live in GameState
 * and the engine stays deterministic and serialisable.
 */

/** Advance the RNG once. Returns the next state and a float in [0, 1). */
export function nextRandom(state: number): { readonly state: number; readonly value: number } {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { state: s, value: ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
}
