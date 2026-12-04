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
  it('migrates a v1 save to the current version with the starting watchman and skill', () => {
    const v1 = { version: 1, savedAt: 5, run: { wave: 4, coins: 10, kills: 3, upgrades: { flame: 1, tempo: 0, ironwork: 0 } } };
    const r = loadSave(memory({ [SAVE_KEY]: JSON.stringify(v1) }));
    expect(r.status).toBe('ok');
    if (r.status !== 'ok') return;
    expect(r.save.version).toBe(3);
    const state = fromSave(r.save, 1);
    expect(state.wave).toBe(4);
    expect(state.watchmen.map((w) => w.kind)).toEqual(['lamplighter']);
    expect(state.equipped[0]).toBe('flareRain');
  });
  it('round-trips hired watchmen and equipped skills', () => {
    const base = createInitialState(1);
    const state = { ...base, wave: 6, watchmen: [...base.watchmen, { id: 2, kind: 'tinker' as const, stars: 3, cooldown: 0, shots: 0 }], equipped: ['stillfrost' as const, null, 'powderKeg' as const] };
    const store = memory();
    writeSave(toSave(state, 1), store);
    const r = loadSave(store);
    if (r.status !== 'ok') throw new Error('expected ok');
    const back = fromSave(r.save, 1);
    expect(back.watchmen.map((w) => [w.kind, w.stars])).toEqual([['lamplighter', 1], ['tinker', 3]]);
    expect(back.equipped).toEqual(state.equipped);
  });
  it('rejects an unknown watchman kind', () => {
    const bad = { version: 2, savedAt: 1, run: { wave: 1, coins: 0, kills: 0, upgrades: { flame: 0, tempo: 0, ironwork: 0 }, watchmen: [{ kind: 'dragon', stars: 1 }], equipped: [null, null, null] } };
    expect(loadSave(memory({ [SAVE_KEY]: JSON.stringify(bad) })).status).toBe('corrupt');
  });
  it('migrates a v2 save to v3 with empty task progress and the best wave', () => {
    const v2 = { version: 2, savedAt: 5, run: { wave: 9, coins: 10, kills: 3, upgrades: { flame: 1, tempo: 0, ironwork: 0 }, watchmen: [{ kind: 'lamplighter', stars: 2 }], equipped: ['flareRain', null, null] } };
    const r = loadSave(memory({ [SAVE_KEY]: JSON.stringify(v2) }));
    if (r.status !== 'ok') throw new Error('expected ok');
    const state = fromSave(r.save, 1);
    expect(state.bestWave).toBe(9);
    expect(state.claimedTasks).toEqual([]);
    expect(state.killsByKind.shambler).toBe(0);
  });
  it('round-trips task progress', () => {
    const base = createInitialState(1);
    const state = { ...base, bestWave: 12, claimedTasks: ['wave-5'], killsByKind: { ...base.killsByKind, skitter: 7 }, skillUses: { ...base.skillUses, flareRain: 3 } };
    const store = memory();
    writeSave(toSave(state, 1), store);
    const r = loadSave(store);
    if (r.status !== 'ok') throw new Error('expected ok');
    const back = fromSave(r.save, 1);
    expect([back.bestWave, back.claimedTasks, back.killsByKind.skitter, back.skillUses.flareRain]).toEqual([12, ['wave-5'], 7, 3]);
  });
});
