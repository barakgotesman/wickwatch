import { applyCommand, createInitialState, step, upgradeCost } from '@/game/engine';
import { TICK } from '@/data/balance';
import { UPGRADE_ORDER } from '@/data/upgrades';
import type { GameState } from '@/types/game';

/** One row of the balance report. */
export interface WaveRow {
  readonly wave: number;
  /** Simulated seconds spent reaching the end of this wave (includes retries). */
  readonly seconds: number;
  readonly falls: number;
  readonly levels: number;
}

/**
 * Headless run with a greedy player: always buys the cheapest affordable upgrade.
 * Reports how long each wave takes and how often the tower falls, to show where
 * progress stalls (the soft wall that Relight is meant to solve).
 */
export function simulate(maxWaves: number, maxSeconds: number, seed = 1): WaveRow[] {
  let s: GameState = createInitialState(seed);
  const rows: WaveRow[] = [];
  let waveStart = 0;
  let falls = 0;
  for (let t = 0; t < maxSeconds && s.wave <= maxWaves; t += TICK) {
    // Greedy spending.
    for (;;) {
      const affordable = UPGRADE_ORDER.filter((id) => s.coins >= upgradeCost(id, s.upgrades[id])).sort(
        (a, b) => upgradeCost(a, s.upgrades[a]) - upgradeCost(b, s.upgrades[b]),
      )[0];
      if (!affordable) break;
      s = applyCommand(s, { type: 'buyUpgrade', id: affordable }).state;
    }
    const before = s.wave;
    const r = step(s, TICK);
    s = r.state;
    for (const e of r.events) if (e.type === 'towerFell') falls += 1;
    if (r.events.some((e) => e.type === 'waveCleared')) {
      rows.push({ wave: before, seconds: Math.round(t - waveStart), falls, levels: Object.values(s.upgrades).reduce((a, b) => a + b, 0) });
      waveStart = t;
      falls = 0;
    }
  }
  return rows;
}
