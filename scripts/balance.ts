import { applyCommand, createInitialState, step, upgradeCost } from '@/game/engine';
import { TICK } from '@/data/balance';
import { UPGRADE_ORDER } from '@/data/upgrades';
import { WATCHMAN_ORDER, WATCHMEN } from '@/data/watchmen';
import type { Command, GameState } from '@/types/game';

/** One row of the balance report. */
export interface WaveRow {
  readonly wave: number;
  /** Simulated seconds spent reaching the end of this wave (includes retries). */
  readonly seconds: number;
  readonly falls: number;
  readonly levels: number;
  readonly watchmen: number;
}

/** Every purchase the player could make right now, with its price. */
function options(s: GameState): { cost: number; command: Command }[] {
  const out: { cost: number; command: Command }[] = [];
  for (const id of UPGRADE_ORDER) out.push({ cost: upgradeCost(id, s.upgrades[id]), command: { type: 'buyUpgrade', id } });
  for (const kind of WATCHMAN_ORDER) {
    const w = s.watchmen.find((x) => x.kind === kind);
    if (!w) out.push({ cost: WATCHMEN[kind].hireCost, command: { type: 'hireWatchman', kind } });
    else if (w.stars < 3) out.push({ cost: WATCHMEN[kind].starCosts[w.stars - 1] ?? Infinity, command: { type: 'starWatchman', kind } });
  }
  return out;
}

/**
 * Headless run with a greedy player: always buys the cheapest available purchase
 * (upgrades, hires, stars) and fires every equipped skill the moment it is ready.
 * Reports how long each wave takes and how often the tower falls, to show where
 * progress stalls (the soft wall that Relight is meant to solve).
 */
export function simulate(maxWaves: number, maxSeconds: number, seed = 1): WaveRow[] {
  let s: GameState = createInitialState(seed);
  const rows: WaveRow[] = [];
  let waveStart = 0;
  let falls = 0;
  for (let t = 0; t < maxSeconds && s.wave <= maxWaves; t += TICK) {
    for (;;) {
      const cheapest = options(s).sort((a, b) => a.cost - b.cost);
      let bought = false;
      for (const o of cheapest) {
        const r = applyCommand(s, o.command);
        if (r.state !== s) {
          s = r.state;
          bought = true;
          break;
        }
      }
      if (!bought) break;
    }
    for (const id of s.equipped) if (id) s = applyCommand(s, { type: 'useSkill', id }).state;
    const before = s.wave;
    const r = step(s, TICK);
    s = r.state;
    for (const e of r.events) if (e.type === 'towerFell') falls += 1;
    if (r.events.some((e) => e.type === 'waveCleared')) {
      rows.push({ wave: before, seconds: Math.round(t - waveStart), falls, levels: Object.values(s.upgrades).reduce((a, b) => a + b, 0), watchmen: s.watchmen.length });
      waveStart = t;
      falls = 0;
    }
  }
  return rows;
}
