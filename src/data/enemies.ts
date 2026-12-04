import type { EnemyKind } from '@/types/game';

export interface EnemyDef {
  readonly hp: number;
  /** Pixels per second. */
  readonly speed: number;
  readonly contactDamage: number;
  readonly attackInterval: number;
  readonly coins: number;
  /** Draw radius in px (rendering hint). */
  readonly radius: number;
  /** Flyers ignore ground effects (puddles, Ember Wall). */
  readonly flying: boolean;
  /** Multiplier on the spawn interval that follows this enemy (packs are tight). */
  readonly spawnGap: number;
  /** Extra copies that spawn with it as one pack. */
  readonly pack: number;
  readonly unlockWave: number;
  /** Relative chance in the wave mix. */
  readonly weight: number;
  readonly boss: boolean;
}

export const ENEMIES: Readonly<Record<EnemyKind, EnemyDef>> = {
  shambler: { hp: 14, speed: 38, contactDamage: 4, attackInterval: 1, coins: 2, radius: 14, flying: false, spawnGap: 1, pack: 0, unlockWave: 1, weight: 10, boss: false },
  skitter: { hp: 6, speed: 85, contactDamage: 2, attackInterval: 0.8, coins: 1, radius: 9, flying: false, spawnGap: 1, pack: 3, unlockWave: 3, weight: 4, boss: false },
  bulwark: { hp: 55, speed: 20, contactDamage: 9, attackInterval: 1.4, coins: 7, radius: 20, flying: false, spawnGap: 1.3, pack: 0, unlockWave: 4, weight: 3, boss: false },
  gloamMoth: { hp: 9, speed: 58, contactDamage: 3, attackInterval: 1, coins: 3, radius: 11, flying: true, spawnGap: 0.8, pack: 0, unlockWave: 5, weight: 3, boss: false },
  snuffer: { hp: 32, speed: 24, contactDamage: 3, attackInterval: 1, coins: 6, radius: 15, flying: false, spawnGap: 1, pack: 0, unlockWave: 6, weight: 2, boss: false },
  mourner: { hp: 36, speed: 22, contactDamage: 3, attackInterval: 1, coins: 6, radius: 15, flying: false, spawnGap: 1, pack: 0, unlockWave: 7, weight: 2, boss: false },
  longNight: { hp: 320, speed: 14, contactDamage: 14, attackInterval: 1.6, coins: 60, radius: 34, flying: false, spawnGap: 1, pack: 0, unlockWave: 10, weight: 0, boss: true },
};

/** Snuffer: while one is this close to the tower, watchmen fire slower. */
export const SNUFFER = { range: 260, fireRateMul: 0.7 } as const;

/** Mourner: revives fallen Shamblers close to it. */
export const MOURNER = { reviveRange: 150, reviveDelay: 3, hpFraction: 0.5 } as const;

/** The Long Night (boss, every 10th wave). Phases by remaining HP. */
export const BOSS = {
  /** Phase 2 starts below this HP fraction, phase 3 below the next. */
  phase2At: 0.66,
  phase3At: 0.33,
  summonEvery: 5,
  summonCount: 2,
  chargeEvery: 6,
  chargeSeconds: 2.2,
  chargeSpeedMul: 5,
  /** Phase 3 darkness: watchmen fire at this fraction of their rate. */
  darknessFireRateMul: 0.6,
  /** Boss resists shockwave push. */
  pushResist: 0.25,
} as const;
