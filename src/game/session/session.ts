import { applyCommand, createInitialState, step } from '@/game/engine';
import { TICK } from '@/data/balance';
import type { Command, GameEvent, GameState } from '@/types/game';

/** Longest frame we simulate in one go; protects against huge catch-up after tab sleep. */
const MAX_FRAME_MS = 250;
/** HUD subscribers hear about state changes at most this often. */
const NOTIFY_INTERVAL_MS = 100;

/** The only door between the engine and the outside world (React, Phaser, storage). */
export interface GameSession {
  /** Latest engine state (immutable). Safe to read every frame. */
  getState(): GameState;
  /** Throttled (~10/s) change notifications for React; also fires at once after commands. */
  subscribe(listener: () => void): () => void;
  /** Every engine event, delivered synchronously as it happens. */
  subscribeEvents(listener: (e: GameEvent) => void): () => void;
  dispatch(command: Command): void;
  /** Advance by a real elapsed time in ms. Runs fixed engine steps. */
  advance(deltaMs: number): void;
  /** Replace the whole state (used when loading a save). */
  reset(state: GameState): void;
  setPaused(paused: boolean): void;
}

/** Create a session around an initial state. The caller owns the frame loop and calls `advance`. */
export function createSession(initial: GameState = createInitialState()): GameSession {
  let state = initial;
  let accumulator = 0;
  let paused = false;
  let sinceNotify = 0;
  let dirty = false;
  const listeners = new Set<() => void>();
  const eventListeners = new Set<(e: GameEvent) => void>();

  const emit = (events: readonly GameEvent[]) => {
    for (const e of events) eventListeners.forEach((l) => l(e));
  };
  const notify = () => {
    dirty = false;
    sinceNotify = 0;
    listeners.forEach((l) => l());
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    subscribeEvents(listener) {
      eventListeners.add(listener);
      return () => void eventListeners.delete(listener);
    },
    dispatch(command) {
      const result = applyCommand(state, command);
      if (result.state === state) return;
      state = result.state;
      emit(result.events);
      notify();
    },
    advance(deltaMs) {
      if (paused) return;
      const clamped = Math.min(Math.max(deltaMs, 0), MAX_FRAME_MS);
      accumulator += clamped / 1000;
      while (accumulator >= TICK) {
        const result = step(state, TICK);
        state = result.state;
        accumulator -= TICK;
        dirty = true;
        emit(result.events);
      }
      sinceNotify += clamped;
      if (dirty && sinceNotify >= NOTIFY_INTERVAL_MS) notify();
    },
    reset(next) {
      state = next;
      accumulator = 0;
      notify();
    },
    setPaused(next) {
      paused = next;
    },
  };
}
