import { ENEMIES } from '@/data/enemies';
import { WAVES } from '@/data/balance';
import type { EnemyKind } from '@/types/game';
import { nextRandom } from './rng';
import { isBossWave, waveSize } from './stats';

/**
 * Build the ordered spawn queue for a wave. Boss waves are the boss alone (it
 * summons its own help); other waves draw from the kinds unlocked by that wave.
 */
export function buildWave(wave: number, rngState: number): { readonly queue: EnemyKind[]; readonly rng: number } {
  if (isBossWave(wave)) return { queue: ['longNight'], rng: rngState };
  const kinds = (Object.keys(ENEMIES) as EnemyKind[]).filter((k) => !ENEMIES[k].boss && ENEMIES[k].unlockWave <= wave);
  const total = kinds.reduce((sum, k) => sum + ENEMIES[k].weight, 0);
  const queue: EnemyKind[] = [];
  let rng = rngState;
  for (let slot = 0; slot < waveSize(wave); slot++) {
    const r = nextRandom(rng);
    rng = r.state;
    let roll = r.value * total;
    let pick: EnemyKind = kinds[0] ?? 'shambler';
    for (const k of kinds) {
      roll -= ENEMIES[k].weight;
      if (roll < 0) {
        pick = k;
        break;
      }
    }
    for (let i = 0; i <= ENEMIES[pick].pack; i++) queue.push(pick);
  }
  return { queue, rng };
}

/** Seconds to wait before the first spawn of a wave. */
export const FIRST_SPAWN_DELAY = WAVES.firstSpawnDelay;
