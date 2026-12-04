/** Shared game types. Pure data shapes: no behaviour, no UI text. */

export type EnemyKind = 'shambler';
export type WatchmanKind = 'lamplighter';
export type UpgradeId = 'flame' | 'tempo' | 'ironwork';
export type Phase = 'fighting' | 'resting';

/** A Hollow creature walking toward the tower. */
export interface Enemy {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  /** Seconds until the next contact attack. */
  readonly attackCd: number;
}

/** A hired defender stationed at the tower. */
export interface Watchman {
  readonly id: number;
  readonly kind: WatchmanKind;
  /** Seconds until the next shot. */
  readonly cooldown: number;
}

/** The complete, serialisable state of a run. Owned by the engine. */
export interface GameState {
  readonly time: number;
  /** Seeded RNG state (uint32). */
  readonly rng: number;
  readonly nextId: number;
  readonly phase: Phase;
  readonly wave: number;
  readonly toSpawn: number;
  readonly spawnTimer: number;
  readonly restTimer: number;
  readonly coins: number;
  readonly towerHp: number;
  readonly upgrades: Readonly<Record<UpgradeId, number>>;
  readonly watchmen: readonly Watchman[];
  readonly enemies: readonly Enemy[];
  /** Totals kept for stats and the first-kill / first-upgrade milestones. */
  readonly kills: number;
}

/** Things that happened during a step; rendering turns them into effects. */
export type GameEvent =
  | { readonly type: 'enemySpawned'; readonly enemyId: number; readonly x: number }
  | { readonly type: 'enemyHit'; readonly enemyId: number; readonly x: number; readonly y: number; readonly damage: number; readonly fromX: number; readonly fromY: number }
  | { readonly type: 'enemyDied'; readonly enemyId: number; readonly x: number; readonly y: number; readonly coins: number }
  | { readonly type: 'towerHit'; readonly damage: number }
  | { readonly type: 'towerFell'; readonly wave: number }
  | { readonly type: 'waveStarted'; readonly wave: number }
  | { readonly type: 'waveCleared'; readonly wave: number; readonly bonus: number }
  | { readonly type: 'upgradeBought'; readonly id: UpgradeId; readonly level: number };

/** Commands are the only way UI or rendering ask the engine to change things. */
export type Command = { readonly type: 'buyUpgrade'; readonly id: UpgradeId };
