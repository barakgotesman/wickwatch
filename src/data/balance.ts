/** Field geometry and global balance numbers. All tunables live in src/data. */

export const FIELD = {
  width: 360,
  height: 640,
  towerX: 180,
  towerY: 548,
  /** Enemies stop and attack once they reach this y. */
  contactY: 520,
  spawnY: -20,
  spawnMarginX: 28,
} as const;

/** Fixed engine timestep in seconds. */
export const TICK = 1 / 60;

export const TOWER = {
  baseHp: 100,
  /** Extra max HP per Ironwork level. */
  hpPerLevel: 25,
} as const;

export const WAVES = {
  /** Waves per district; the last one is the boss (phase 5). */
  perDistrict: 10,
  restSeconds: 2.5,
  firstSpawnDelay: 0.6,
  baseCount: 5,
  countPerWave: 2,
  spawnInterval: 0.85,
  /** Minimum spawn interval so late waves stay readable. */
  minSpawnInterval: 0.35,
  intervalShrinkPerWave: 0.02,
  hpGrowth: 1.14,
  bonusCoinsPerWave: 4,
  /** Each wave adds this fraction to coin rewards per kill. */
  coinGrowthPerWave: 0.08,
  bossEvery: 10,
} as const;

export const START = {
  coins: 0,
  seed: 0x5eed1e55,
} as const;
