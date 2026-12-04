import { START, WAVES } from '@/data/balance';
import type { GameState } from '@/types/game';
import { towerMaxHp, waveSize } from './stats';

/** A fresh run: wave 1 about to begin, one Lamplighter on duty. */
export function createInitialState(seed: number = START.seed): GameState {
  const upgrades = { flame: 0, tempo: 0, ironwork: 0 } as const;
  return {
    time: 0,
    rng: seed >>> 0,
    nextId: 2,
    phase: 'fighting',
    wave: 1,
    toSpawn: waveSize(1),
    spawnTimer: WAVES.firstSpawnDelay,
    restTimer: 0,
    coins: START.coins,
    towerHp: towerMaxHp(upgrades),
    upgrades,
    watchmen: [{ id: 1, kind: 'lamplighter', cooldown: 0.3 }],
    enemies: [],
    kills: 0,
  };
}

/** Reset the current wave after the tower falls: gentle, keeps coins and upgrades. */
export function restartWave(state: GameState): GameState {
  return {
    ...state,
    phase: 'fighting',
    toSpawn: waveSize(state.wave),
    spawnTimer: WAVES.firstSpawnDelay,
    enemies: [],
    towerHp: towerMaxHp(state.upgrades),
  };
}
