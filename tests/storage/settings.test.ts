import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, SETTINGS_KEY, writeSettings } from '@/storage/settings';

/** In-memory stand-in for localStorage. */
function memory(initial?: string) {
  let value = initial ?? null;
  return {
    getItem: (k: string) => (k === SETTINGS_KEY ? value : null),
    setItem: (_k: string, v: string) => {
      value = v;
    },
  };
}

describe('settings storage', () => {
  it('returns defaults when nothing is stored or storage is unavailable', () => {
    expect(loadSettings(memory())).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips a saved value', () => {
    const store = memory();
    expect(writeSettings({ ...DEFAULT_SETTINGS, muted: true }, store)).toBe(true);
    expect(loadSettings(store).muted).toBe(true);
  });

  it('falls back to defaults for corrupt or out-of-range data', () => {
    expect(loadSettings(memory('{not json'))).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(memory(JSON.stringify({ ...DEFAULT_SETTINGS, music: 5 })))).toEqual(DEFAULT_SETTINGS);
  });

  it('reports failure when storage refuses the write', () => {
    expect(writeSettings(DEFAULT_SETTINGS, { setItem: () => { throw new Error('quota'); } })).toBe(false);
    expect(writeSettings(DEFAULT_SETTINGS, null)).toBe(false);
  });
});
