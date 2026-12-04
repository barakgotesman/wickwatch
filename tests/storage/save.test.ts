import { describe, expect, it } from 'vitest';
import { BACKUP_KEY, SAVE_KEY, fromSave, loadSave, toSave, writeSave } from '@/storage/save';
import { createInitialState, towerMaxHp } from '@/game/engine';

/** Minimal in-memory Storage for tests. */
function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('save', () => {
  it('reports none when empty', () => {
    expect(loadSave(memory()).status).toBe('none');
  });
  it('round-trips a run', () => {
    const state = { ...createInitialState(1), wave: 7, coins: 123.9, kills: 40, upgrades: { flame: 3, tempo: 2, ironwork: 1 } };
    const store = memory();
    expect(writeSave(toSave(state, 1000), store)).toBe(true);
    const loaded = loadSave(store);
    expect(loaded.status).toBe('ok');
    if (loaded.status !== 'ok') return;
    const restored = fromSave(loaded.save, 1);
    expect(restored.wave).toBe(7);
    expect(restored.coins).toBe(123);
    expect(restored.upgrades).toEqual(state.upgrades);
    expect(restored.towerHp).toBe(towerMaxHp(state.upgrades));
  });
  it('gives a readable message for broken JSON and keeps a backup', () => {
    const store = memory({ [SAVE_KEY]: '{nope' });
    const r = loadSave(store);
    expect(r.status).toBe('corrupt');
    if (r.status === 'corrupt') expect(r.message.length).toBeGreaterThan(10);
    expect(store.data.get(BACKUP_KEY)).toBe('{nope');
    expect(store.data.get(SAVE_KEY)).toBe('{nope'); // never silently wiped
  });
  it('rejects invalid values', () => {
    const bad = JSON.stringify({ version: 1, savedAt: 1, run: { wave: -3, coins: 0, kills: 0, upgrades: { flame: 0, tempo: 0, ironwork: 0 } } });
    expect(loadSave(memory({ [SAVE_KEY]: bad })).status).toBe('corrupt');
  });
  it('rejects saves from the future', () => {
    expect(loadSave(memory({ [SAVE_KEY]: JSON.stringify({ version: 99 }) })).status).toBe('corrupt');
  });
  it('returns false when storage throws on write', () => {
    const full = { setItem: () => { throw new Error('quota'); } };
    expect(writeSave(toSave(createInitialState(1), 1), full)).toBe(false);
  });
});
