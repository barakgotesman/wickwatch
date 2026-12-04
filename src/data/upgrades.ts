import type { UpgradeId } from '@/types/game';

export interface UpgradeDef {
  readonly baseCost: number;
  readonly growth: number;
  /** Multiplicative (damage, rate) or additive (hp) gain per level; see engine/stats. */
  readonly perLevel: number;
}

export const UPGRADES: Readonly<Record<UpgradeId, UpgradeDef>> = {
  flame: { baseCost: 8, growth: 1.35, perLevel: 0.25 },
  tempo: { baseCost: 12, growth: 1.4, perLevel: 0.15 },
  ironwork: { baseCost: 10, growth: 1.38, perLevel: 1 },
};

/** Display order in the upgrade bar. */
export const UPGRADE_ORDER: readonly UpgradeId[] = ['flame', 'tempo', 'ironwork'];
