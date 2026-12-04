import type { WatchmanKind } from '@/types/game';

export interface WatchmanDef {
  readonly damage: number;
  /** Seconds between actions at base level. */
  readonly interval: number;
  readonly range: number;
  /** Horizontal offset from the tower centre for the muzzle and figure (px). */
  readonly slotX: number;
  readonly hireCost: number;
  /** Cost to reach star 2 and star 3. */
  readonly starCosts: readonly [number, number];
  /** Earliest wave at which this watchman can be hired. */
  readonly unlockWave: number;
}

export const WATCHMEN: Readonly<Record<WatchmanKind, WatchmanDef>> = {
  lamplighter: { damage: 7, interval: 0.8, range: 480, slotX: 0, hireCost: 0, starCosts: [40, 160], unlockWave: 1 },
  bellringer: { damage: 3, interval: 3.2, range: 130, slotX: -34, hireCost: 60, starCosts: [90, 260], unlockWave: 2 },
  mothHunter: { damage: 24, interval: 2, range: 560, slotX: 34, hireCost: 140, starCosts: [160, 420], unlockWave: 4 },
  tinker: { damage: 6, interval: 2.2, range: 400, slotX: -62, hireCost: 240, starCosts: [260, 620], unlockWave: 6 },
  chandler: { damage: 0, interval: 1.5, range: 0, slotX: 62, hireCost: 360, starCosts: [380, 800], unlockWave: 8 },
};

export const WATCHMAN_ORDER: readonly WatchmanKind[] = ['lamplighter', 'bellringer', 'mothHunter', 'tinker', 'chandler'];

/** Three-star specials and shared tunables. */
export const SPECIAL = {
  lamplighter: { igniteEvery: 10, burnSeconds: 3, burnDps: 4 },
  bellringer: { radius: 130, push: 30, stunSeconds: 1 },
  mothHunter: { pierce: 2, lineWidth: 18 },
  tinker: { splash: 46, puddleSeconds: 4, puddleDps: 6, puddleSize: 50 },
  chandler: { heal: 4, shield: 30 },
} as const;
