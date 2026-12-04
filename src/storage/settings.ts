import { z } from 'zod';

/** Storage key for player preferences (kept apart from the game save so a bad save never touches them). */
export const SETTINGS_KEY = 'wickwatch.settings.v1';

const settingsSchema = z.object({
  version: z.literal(1),
  muted: z.boolean(),
  music: z.number().min(0).max(1),
  sfx: z.number().min(0).max(1),
});

/** Player preferences. */
export type Settings = z.infer<typeof settingsSchema>;

/** Defaults used on first run and whenever stored settings are unreadable. */
export const DEFAULT_SETTINGS: Settings = { version: 1, muted: false, music: 0.6, sfx: 0.9 };

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'setItem'>;

/** localStorage when the browser allows touching it (sandboxed frames can throw), otherwise null. */
function browserStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Read preferences. Never throws; falls back to defaults for missing or invalid data. */
export function loadSettings(storage: ReadStorage | null = browserStorage()): Settings {
  try {
    const text = storage?.getItem(SETTINGS_KEY) ?? null;
    if (text === null) return DEFAULT_SETTINGS;
    const parsed = settingsSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Write preferences. Returns false when storage refuses (quota, private mode). */
export function writeSettings(settings: Settings, storage: WriteStorage | null = browserStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
