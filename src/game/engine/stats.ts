import { ENEMIES } from '@/data/enemies';
import { TOWER, WAVES } from '@/data/balance';
import { UPGRADES } from '@/data/upgrades';
import { WATCHMEN } from '@/data/watchmen';
import type { EnemyKind, GameState, UpgradeId, WatchmanKind } from '@/types/game';

/** Cost of the next level of an upgrade, rounded up so it is always a whole number of coins. */
export function upgradeCost(id: UpgradeId, level: number): number {
  const def = UPGRADES[id];
  return Math.ceil(def.baseCost * Math.pow(def.growth, level));
}

/** Damage of one shot, after the Flame upgrade. */
export function shotDamage(kind: WatchmanKind, upgrades: GameState['upgrades']): number {
  return WATCHMEN[kind].damage * (1 + UPGRADES.flame.perLevel * upgrades.flame);
}

/** Shots per second, after the Tempo upgrade. */
export function shotsPerSecond(kind: WatchmanKind, upgrades: GameState['upgrades']): number {
  return WATCHMEN[kind].fireRate * (1 + UPGRADES.tempo.perLevel * upgrades.tempo);
}

/** Maximum tower HP, after Ironwork. */
export function towerMaxHp(upgrades: GameState['upgrades']): number {
  return TOWER.baseHp + TOWER.hpPerLevel * UPGRADES.ironwork.perLevel * upgrades.ironwork;
}

/** Number of enemies in a wave. */
export function waveSize(wave: number): number {
  return WAVES.baseCount + WAVES.countPerWave * (wave - 1);
}

/** Seconds between spawns in a wave. */
export function spawnInterval(wave: number): number {
  return Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - WAVES.intervalShrinkPerWave * (wave - 1));
}

/** HP of an enemy spawned in the given wave. */
export function enemyHpForWave(kind: EnemyKind, wave: number): number {
  return Math.round(ENEMIES[kind].hp * Math.pow(WAVES.hpGrowth, wave - 1));
}

/** Coins awarded for clearing a wave. */
export function waveBonus(wave: number): number {
  return WAVES.bonusCoinsPerWave * wave;
}
