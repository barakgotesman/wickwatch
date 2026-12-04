import { FIELD } from '@/data/balance';
import type { Bomb, Enemy, GameEvent, GameState, Grave, Watchman, WatchmanKind, Zone } from '@/types/game';
import { nextRandom } from './rng';

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/**
 * A mutable working copy of GameState used inside one step. It is built from
 * fresh copies, so the caller's state is never touched; the result is frozen
 * back into a GameState at the end of the step.
 */
export interface Draft extends Omit<Mutable<GameState>, 'enemies' | 'watchmen' | 'zones' | 'bombs' | 'graves' | 'queue' | 'skills' | 'equipped' | 'killsByKind' | 'skillUses'> {
  enemies: Mutable<Enemy>[];
  watchmen: Mutable<Watchman>[];
  zones: Mutable<Zone>[];
  bombs: Mutable<Bomb>[];
  graves: Mutable<Grave>[];
  queue: GameState['queue'][number][];
  skills: Mutable<Record<keyof GameState['skills'], number>>;
  equipped: (GameState['equipped'][number])[];
  killsByKind: Mutable<GameState['killsByKind']>;
  skillUses: Mutable<GameState['skillUses']>;
  events: GameEvent[];
}

/** Copy a state into a draft. */
export function toDraft(s: GameState): Draft {
  return {
    ...s,
    enemies: s.enemies.map((e) => ({ ...e })),
    watchmen: s.watchmen.map((w) => ({ ...w })),
    zones: s.zones.map((z) => ({ ...z })),
    bombs: s.bombs.map((b) => ({ ...b })),
    graves: s.graves.map((g) => ({ ...g })),
    queue: [...s.queue],
    skills: { ...s.skills },
    equipped: [...s.equipped],
    killsByKind: { ...s.killsByKind },
    skillUses: { ...s.skillUses },
    events: [],
  };
}

/** Freeze a draft back into plain state (events are returned separately). */
export function fromDraft(d: Draft): GameState {
  const { events: _events, ...rest } = d;
  void _events;
  return rest;
}

/** Draw one float in [0, 1) from the draft's RNG. */
export function rand(d: Draft): number {
  const r = nextRandom(d.rng);
  d.rng = r.state;
  return r.value;
}

/** Squared distance from the tower to a point. */
export function towerDistSq(x: number, y: number): number {
  const dx = x - FIELD.towerX;
  const dy = y - FIELD.towerY;
  return dx * dx + dy * dy;
}

/** Apply damage and emit a hit event (with the soldier who fired it, if any). Death is resolved later in the step. */
export function hit(d: Draft, e: Mutable<Enemy>, damage: number, fromX: number, fromY: number, source?: WatchmanKind): void {
  e.hp -= damage;
  d.events.push({ type: 'enemyHit', enemyId: e.id, x: e.x, y: e.y, damage, fromX, fromY, source });
}

/** Set an enemy burning; a stronger or longer burn wins. */
export function ignite(d: Draft, e: Mutable<Enemy>, seconds: number, dps: number): void {
  e.burnUntil = Math.max(e.burnUntil, d.time + seconds);
  e.burnDps = Math.max(e.burnUntil > d.time ? e.burnDps : 0, dps);
}

/** Whether an enemy can currently be targeted (on screen and alive). */
export function targetable(e: Enemy): boolean {
  return e.hp > 0 && e.y >= 0;
}
