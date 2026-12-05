/** Shared game types. Pure data shapes: no behaviour, no UI text. */

export type EnemyKind = 'shambler' | 'skitter' | 'bulwark' | 'gloamMoth' | 'snuffer' | 'mourner' | 'longNight';
export type WatchmanKind = 'lamplighter' | 'bellringer' | 'mothHunter' | 'tinker' | 'chandler';
export type SkillId = 'flareRain' | 'stillfrost' | 'powderKeg' | 'dawnbreak' | 'secondWind' | 'emberWall';
export type UpgradeId = 'flame' | 'tempo' | 'ironwork';
export type Phase = 'fighting' | 'resting';

/** A Hollow creature walking (or flying) toward the tower. */
export interface Enemy {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  /** Seconds until the next contact attack. */
  readonly attackCd: number;
  /** Burning until this engine time, at `burnDps` per second. */
  readonly burnUntil: number;
  readonly burnDps: number;
  readonly stunUntil: number;
  readonly frozenUntil: number;
  /** Boss: seconds until the next summon. Mourner: unused. */
  readonly abilityCd: number;
  /** Boss: charging until this engine time. */
  readonly chargeUntil: number;
}

/** A hired defender stationed at the tower. */
export interface Watchman {
  readonly id: number;
  readonly kind: WatchmanKind;
  /** 1..3. Specials unlock at 3. */
  readonly stars: number;
  /** Seconds until the next action. */
  readonly cooldown: number;
  /** Shots fired so far (Lamplighter ignites every 10th at 3 stars). */
  readonly shots: number;
  /** Enemy the player told this watchman to focus; ignored (and cleared) once it dies. Not saved. */
  readonly focus?: number;
}

/** A damaging area on the ground (burning puddle, Ember Wall). Flyers ignore it. */
export interface Zone {
  readonly id: number;
  readonly kind: 'puddle' | 'wall';
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly dps: number;
  readonly until: number;
}

/** A Powder Keg waiting to explode. */
export interface Bomb {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly at: number;
}

/** Where a Shambler fell near a Mourner; it may rise again. */
export interface Grave {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly at: number;
}

/** The complete, serialisable state of a run. Owned by the engine. */
export interface GameState {
  readonly time: number;
  /** Seeded RNG state (uint32). */
  readonly rng: number;
  readonly nextId: number;
  readonly phase: Phase;
  readonly wave: number;
  /** Enemies still to spawn this wave, in order. */
  readonly queue: readonly EnemyKind[];
  readonly spawnTimer: number;
  readonly restTimer: number;
  readonly coins: number;
  readonly towerHp: number;
  /** Absorbs tower damage first (Chandler at 3 stars). */
  readonly shield: number;
  readonly upgrades: Readonly<Record<UpgradeId, number>>;
  readonly watchmen: readonly Watchman[];
  readonly enemies: readonly Enemy[];
  readonly zones: readonly Zone[];
  readonly bombs: readonly Bomb[];
  readonly graves: readonly Grave[];
  /** Seconds of cooldown remaining per skill. */
  readonly skills: Readonly<Record<SkillId, number>>;
  /** Three equipped slots. */
  readonly equipped: readonly (SkillId | null)[];
  /** Second Wind lasts until this engine time. */
  readonly hasteUntil: number;
  readonly kills: number;
  /** Kills per Hollow kind (feeds tasks). */
  readonly killsByKind: Readonly<Record<EnemyKind, number>>;
  /** Times each skill was used (feeds tasks). */
  readonly skillUses: Readonly<Record<SkillId, number>>;
  /** Highest wave reached so far. */
  readonly bestWave: number;
  /** Ids of tasks whose reward was collected. */
  readonly claimedTasks: readonly string[];
}

/** Things that happened during a step; rendering turns them into effects. */
export type GameEvent =
  | { readonly type: 'enemySpawned'; readonly enemyId: number; readonly kind: EnemyKind; readonly x: number }
  | { readonly type: 'enemyHit'; readonly enemyId: number; readonly x: number; readonly y: number; readonly damage: number; readonly fromX: number; readonly fromY: number; readonly source?: WatchmanKind }
  | { readonly type: 'enemyDied'; readonly enemyId: number; readonly kind: EnemyKind; readonly x: number; readonly y: number; readonly coins: number }
  | { readonly type: 'enemyRevived'; readonly enemyId: number; readonly x: number; readonly y: number }
  | { readonly type: 'towerHit'; readonly damage: number }
  | { readonly type: 'towerHealed'; readonly amount: number }
  | { readonly type: 'towerFell'; readonly wave: number }
  | { readonly type: 'waveStarted'; readonly wave: number; readonly boss: boolean }
  | { readonly type: 'waveCleared'; readonly wave: number; readonly bonus: number }
  | { readonly type: 'shockwave'; readonly x: number; readonly y: number; readonly radius: number }
  | { readonly type: 'skillUsed'; readonly id: SkillId; readonly x: number; readonly y: number }
  | { readonly type: 'skillUnlocked'; readonly id: SkillId }
  | { readonly type: 'bombExploded'; readonly x: number; readonly y: number; readonly radius: number }
  | { readonly type: 'bossPhase'; readonly phase: 1 | 2 | 3 }
  | { readonly type: 'watchmanHired'; readonly kind: WatchmanKind }
  | { readonly type: 'watchmanStarred'; readonly kind: WatchmanKind; readonly stars: number }
  | { readonly type: 'taskClaimed'; readonly id: string; readonly reward: number }
  | { readonly type: 'upgradeBought'; readonly id: UpgradeId; readonly level: number };

/** Commands are the only way UI or rendering ask the engine to change things. */
export type Command =
  | { readonly type: 'buyUpgrade'; readonly id: UpgradeId }
  | { readonly type: 'hireWatchman'; readonly kind: WatchmanKind }
  | { readonly type: 'starWatchman'; readonly kind: WatchmanKind }
  | { readonly type: 'useSkill'; readonly id: SkillId; readonly x?: number; readonly y?: number }
  | { readonly type: 'claimTask'; readonly id: string }
  /** Make a watchman shoot a chosen enemy (null goes back to automatic targeting). */
  | { readonly type: 'focusWatchman'; readonly kind: WatchmanKind; readonly enemyId: number | null }
  | { readonly type: 'equipSkill'; readonly slot: number; readonly id: SkillId };
