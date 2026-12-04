import { z } from 'zod';
import { createInitialState } from '@/game/engine';
import { towerMaxHp, waveSize } from '@/game/engine/stats';
import { WAVES } from '@/data/balance';
import type { GameState } from '@/types/game';

/** localStorage key for the live save. */
export const SAVE_KEY = 'wickwatch.save';
/** A corrupt save is moved here instead of being wiped, so nothing is lost silently. */
export const BACKUP_KEY = 'wickwatch.save.corrupt';
export const CURRENT_VERSION = 1;

const upgradeLevel = z.number().int().min(0).max(10_000);

/** Persisted shape of a run (v1). Enemies in flight are not saved: the wave restarts. */
export const saveV1 = z.object({
  version: z.literal(1),
  savedAt: z.number().int().nonnegative(),
  run: z.object({
    wave: z.number().int().min(1).max(100_000),
    coins: z.number().min(0).max(1e15),
    kills: z.number().int().min(0),
    upgrades: z.object({ flame: upgradeLevel, tempo: upgradeLevel, ironwork: upgradeLevel }),
  }),
});
export type SaveV1 = z.infer<typeof saveV1>;

/** Result of reading the save slot. */
export type LoadResult =
  | { readonly status: 'none' }
  | { readonly status: 'ok'; readonly save: SaveV1 }
  | { readonly status: 'corrupt'; readonly message: string };

/**
 * Migrations from older versions, keyed by the version they upgrade FROM.
 * Each returns data for the next version. None are needed yet; the table exists
 * so version 2 has a place to land.
 */
const migrations: Readonly<Record<number, (data: unknown) => unknown>> = {};

/** Bring raw parsed JSON up to the current version, or throw a readable Error. */
function migrate(raw: unknown): unknown {
  let data = raw;
  for (;;) {
    const version = typeof data === 'object' && data !== null ? (data as { version?: unknown }).version : undefined;
    if (typeof version !== 'number') throw new Error('The save has no version number.');
    if (version === CURRENT_VERSION) return data;
    if (version > CURRENT_VERSION) throw new Error(`The save is from a newer game version (v${version}).`);
    const fn = migrations[version];
    if (!fn) throw new Error(`No migration exists for save version ${version}.`);
    data = fn(data);
  }
}

/** Read and validate the save. Never throws; never deletes a bad save. */
export function loadSave(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): LoadResult {
  let text: string | null;
  try {
    text = storage.getItem(SAVE_KEY);
  } catch {
    return { status: 'corrupt', message: 'Browser storage is not available, so progress cannot be loaded.' };
  }
  if (text === null) return { status: 'none' };
  try {
    const parsed: unknown = JSON.parse(text);
    const result = saveV1.safeParse(migrate(parsed));
    if (!result.success) throw new Error(result.error.issues[0]?.message ?? 'The save data is invalid.');
    return { status: 'ok', save: result.data };
  } catch (err) {
    try {
      storage.setItem(BACKUP_KEY, text);
    } catch {
      /* backup is best effort */
    }
    const reason = err instanceof Error ? err.message : 'unknown problem';
    return { status: 'corrupt', message: `Your saved progress could not be read (${reason}). A copy was kept; starting a new night.` };
  }
}

/** Build a save from live state. */
export function toSave(state: GameState, savedAt: number): SaveV1 {
  return {
    version: 1,
    savedAt,
    run: { wave: state.wave, coins: Math.floor(state.coins), kills: state.kills, upgrades: { ...state.upgrades } },
  };
}

/** Rebuild playable state from a save: the saved wave restarts with a full wick. */
export function fromSave(save: SaveV1, seed?: number): GameState {
  const base = createInitialState(seed);
  const upgrades = save.run.upgrades;
  return {
    ...base,
    wave: save.run.wave,
    toSpawn: waveSize(save.run.wave),
    spawnTimer: WAVES.firstSpawnDelay,
    coins: save.run.coins,
    kills: save.run.kills,
    upgrades,
    towerHp: towerMaxHp(upgrades),
  };
}

/** Write the save. Returns false when storage refuses (quota, private mode). */
export function writeSave(save: SaveV1, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
