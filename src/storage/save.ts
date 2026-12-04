import { z } from 'zod';
import { createInitialState } from '@/game/engine';
import { freshSkills, shieldFor } from '@/game/engine/state';
import { buildWave } from '@/game/engine/waves';
import { towerMaxHp } from '@/game/engine/stats';
import { WAVES } from '@/data/balance';
import { SKILL_ORDER, SKILL_SLOTS } from '@/data/skills';
import { WATCHMAN_ORDER } from '@/data/watchmen';
import type { GameState, SkillId, Watchman } from '@/types/game';

/** localStorage key for the live save. */
export const SAVE_KEY = 'wickwatch.save';
/** A corrupt save is moved here instead of being wiped, so nothing is lost silently. */
export const BACKUP_KEY = 'wickwatch.save.corrupt';
export const CURRENT_VERSION = 2;

const upgradeLevel = z.number().int().min(0).max(10_000);
const upgrades = z.object({ flame: upgradeLevel, tempo: upgradeLevel, ironwork: upgradeLevel });
const baseRun = {
  wave: z.number().int().min(1).max(100_000),
  coins: z.number().min(0).max(1e15),
  kills: z.number().int().min(0),
  upgrades,
};

/** v1: wave, coins, kills, upgrades. Kept only so migrations can be typed and tested. */
export const saveV1 = z.object({ version: z.literal(1), savedAt: z.number().int().nonnegative(), run: z.object(baseRun) });

/** v2 adds hired watchmen (with stars) and the equipped skill slots. Enemies in flight are not saved. */
export const saveV2 = z.object({
  version: z.literal(2),
  savedAt: z.number().int().nonnegative(),
  run: z.object({
    ...baseRun,
    watchmen: z.array(z.object({ kind: z.enum(WATCHMAN_ORDER as [string, ...string[]]), stars: z.number().int().min(1).max(3) })).max(WATCHMAN_ORDER.length),
    equipped: z.array(z.enum(SKILL_ORDER as [string, ...string[]]).nullable()).length(SKILL_SLOTS),
  }),
});
export type Save = z.infer<typeof saveV2>;

/** Result of reading the save slot. */
export type LoadResult =
  | { readonly status: 'none' }
  | { readonly status: 'ok'; readonly save: Save }
  | { readonly status: 'corrupt'; readonly message: string };

/** Migrations keyed by the version they upgrade FROM; each returns data for the next version. */
const migrations: Readonly<Record<number, (data: unknown) => unknown>> = {
  1: (data) => {
    const v1 = saveV1.parse(data);
    return { ...v1, version: 2, run: { ...v1.run, watchmen: [{ kind: 'lamplighter', stars: 1 }], equipped: ['flareRain', null, null] } };
  },
};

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

/** Storage that always throws; stands in when the browser blocks localStorage (sandboxed frames, some privacy modes). */
const blockedStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: () => {
    throw new Error('storage blocked');
  },
  setItem: () => {
    throw new Error('storage blocked');
  },
};

/** localStorage if the browser allows touching it, otherwise a stub that throws on use. */
function defaultStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    return localStorage;
  } catch {
    return blockedStorage;
  }
}

/** Read and validate the save. Never throws; never deletes a bad save. */
export function loadSave(storage: Pick<Storage, 'getItem' | 'setItem'> = defaultStorage()): LoadResult {
  let text: string | null;
  try {
    text = storage.getItem(SAVE_KEY);
  } catch {
    return { status: 'corrupt', message: 'Browser storage is not available, so progress cannot be loaded.' };
  }
  if (text === null) return { status: 'none' };
  try {
    const parsed: unknown = JSON.parse(text);
    const result = saveV2.safeParse(migrate(parsed));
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
export function toSave(state: GameState, savedAt: number): Save {
  return {
    version: 2,
    savedAt,
    run: {
      wave: state.wave,
      coins: Math.floor(state.coins),
      kills: state.kills,
      upgrades: { ...state.upgrades },
      watchmen: state.watchmen.map((w) => ({ kind: w.kind, stars: w.stars })),
      equipped: [...state.equipped],
    },
  };
}

/** Rebuild playable state from a save: the saved wave restarts with a full wick. */
export function fromSave(save: Save, seed?: number): GameState {
  const base = createInitialState(seed);
  const watchmen: Watchman[] = save.run.watchmen.map((w, i) => ({ id: i + 1, kind: w.kind as Watchman['kind'], stars: w.stars, cooldown: 0.3, shots: 0 }));
  const wave = buildWave(save.run.wave, base.rng);
  return {
    ...base,
    rng: wave.rng,
    nextId: watchmen.length + 2,
    wave: save.run.wave,
    queue: wave.queue,
    spawnTimer: WAVES.firstSpawnDelay,
    coins: save.run.coins,
    kills: save.run.kills,
    upgrades: save.run.upgrades,
    watchmen,
    equipped: save.run.equipped as (SkillId | null)[],
    skills: freshSkills(),
    towerHp: towerMaxHp(save.run.upgrades),
    shield: shieldFor(watchmen),
  };
}

/** Write the save. Returns false when storage refuses (quota, private mode). */
export function writeSave(save: Save, storage: Pick<Storage, 'setItem'> = defaultStorage()): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
