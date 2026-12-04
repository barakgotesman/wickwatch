import { createInitialState, step } from '@/game/engine';
import { TICK } from '@/data/balance';
import type { Enemy, EnemyKind, GameEvent, GameState, Watchman, WatchmanKind } from '@/types/game';

/** Run the engine for `seconds` of simulated time, collecting events. */
export function run(state: GameState, seconds: number): { state: GameState; events: GameEvent[] } {
  let s = state;
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    const r = step(s, TICK);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

/** An enemy with sensible defaults. */
export function enemy(id: number, x: number, y: number, hp = 10, kind: EnemyKind = 'shambler'): Enemy {
  return { id, kind, x, y, hp, maxHp: hp, attackCd: 0, burnUntil: 0, burnDps: 0, stunUntil: 0, frozenUntil: 0, abilityCd: kind === 'longNight' ? 3 : 0, chargeUntil: 0 };
}

/** A watchman ready to act. */
export function watchman(kind: WatchmanKind, stars = 1, id = 1): Watchman {
  return { id, kind, stars, cooldown: 0, shots: 0 };
}

/** A quiet arena: no queue, no watchmen, no enemies. Override what the test needs. */
export function arena(over: Partial<GameState> = {}): GameState {
  return { ...createInitialState(1), queue: [], watchmen: [], enemies: [], ...over };
}
