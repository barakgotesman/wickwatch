import { describe, expect, it, vi } from 'vitest';
import { createSession } from '@/game/session/session';
import { createInitialState } from '@/game/engine';

describe('session', () => {
  it('advances in fixed steps regardless of frame size', () => {
    const a = createSession(createInitialState(3));
    const b = createSession(createInitialState(3));
    for (let i = 0; i < 100; i++) a.advance(16);
    for (let i = 0; i < 32; i++) b.advance(50);
    // Same total real time (1600ms) must land within one tick of each other.
    expect(Math.abs(a.getState().time - b.getState().time)).toBeLessThan(0.02);
  });
  it('throttles subscriber notifications to roughly 10 per second', () => {
    const s = createSession(createInitialState(3));
    const spy = vi.fn();
    s.subscribe(spy);
    for (let i = 0; i < 60; i++) s.advance(16.67);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(11);
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(8);
  });
  it('notifies immediately after a command and ignores refused ones', () => {
    const s = createSession({ ...createInitialState(3), coins: 50 });
    const spy = vi.fn();
    s.subscribe(spy);
    s.dispatch({ type: 'buyUpgrade', id: 'flame' });
    expect(spy).toHaveBeenCalledTimes(1);
    const poor = createSession(createInitialState(3));
    const spy2 = vi.fn();
    poor.subscribe(spy2);
    poor.dispatch({ type: 'buyUpgrade', id: 'flame' });
    expect(spy2).not.toHaveBeenCalled();
  });
  it('clamps huge frames and honours pause', () => {
    const s = createSession(createInitialState(3));
    s.advance(60_000);
    expect(s.getState().time).toBeLessThanOrEqual(0.26);
    s.setPaused(true);
    const t = s.getState().time;
    s.advance(100);
    expect(s.getState().time).toBe(t);
  });
  it('unsubscribes cleanly', () => {
    const s = createSession(createInitialState(3));
    const spy = vi.fn();
    const off = s.subscribe(spy);
    off();
    s.reset(createInitialState(4));
    expect(spy).not.toHaveBeenCalled();
  });
});
