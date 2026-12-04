import type { EnemyKind } from '@/types/game';

export interface EnemyDef {
  readonly hp: number;
  /** Pixels per second. */
  readonly speed: number;
  /** Damage dealt to the tower per hit. */
  readonly contactDamage: number;
  /** Seconds between contact hits. */
  readonly attackInterval: number;
  readonly coins: number;
  /** Draw radius in px (rendering hint). */
  readonly radius: number;
}

export const ENEMIES: Readonly<Record<EnemyKind, EnemyDef>> = {
  shambler: { hp: 14, speed: 38, contactDamage: 4, attackInterval: 1, coins: 2, radius: 14 },
};
