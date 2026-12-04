import { START, WAVES } from '@/data/balance';
import { SKILL_ORDER, SKILL_SLOTS } from '@/data/skills';
import { SPECIAL } from '@/data/watchmen';
import type { GameState, SkillId, Watchman } from '@/types/game';
import { buildWave } from './waves';
import { towerMaxHp } from './stats';

/** Zeroed cooldowns for every skill. */
export function freshSkills(): Record<SkillId, number> {
  return Object.fromEntries(SKILL_ORDER.map((id) => [id, 0])) as Record<SkillId, number>;
}

/** Empty equip slots with the first skill in slot one. */
export function defaultEquipped(): (SkillId | null)[] {
  const slots: (SkillId | null)[] = Array.from({ length: SKILL_SLOTS }, () => null);
  slots[0] = 'flareRain';
  return slots;
}

/** Shield granted at the start of each wave (Chandler at 3 stars). */
export function shieldFor(watchmen: readonly Watchman[]): number {
  return watchmen.some((w) => w.kind === 'chandler' && w.stars >= 3) ? SPECIAL.chandler.shield : 0;
}

/** A fresh run: wave 1 about to begin, one Lamplighter on duty. */
export function createInitialState(seed: number = START.seed): GameState {
  const upgrades = { flame: 0, tempo: 0, ironwork: 0 } as const;
  const wave = buildWave(1, seed >>> 0);
  return {
    time: 0,
    rng: wave.rng,
    nextId: 2,
    phase: 'fighting',
    wave: 1,
    queue: wave.queue,
    spawnTimer: WAVES.firstSpawnDelay,
    restTimer: 0,
    coins: START.coins,
    towerHp: towerMaxHp(upgrades),
    shield: 0,
    upgrades,
    watchmen: [{ id: 1, kind: 'lamplighter', stars: 1, cooldown: 0.3, shots: 0 }],
    enemies: [],
    zones: [],
    bombs: [],
    graves: [],
    skills: freshSkills(),
    equipped: defaultEquipped(),
    hasteUntil: 0,
    kills: 0,
  };
}

/** Reset the current wave after the tower falls: gentle, keeps coins, upgrades and watchmen. */
export function restartWave(state: GameState): GameState {
  const wave = buildWave(state.wave, state.rng);
  return {
    ...state,
    phase: 'fighting',
    rng: wave.rng,
    queue: wave.queue,
    spawnTimer: WAVES.firstSpawnDelay,
    enemies: [],
    zones: [],
    bombs: [],
    graves: [],
    towerHp: towerMaxHp(state.upgrades),
    shield: shieldFor(state.watchmen),
  };
}
