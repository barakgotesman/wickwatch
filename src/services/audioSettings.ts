import { loadSettings, writeSettings, type Settings } from '@/storage/settings';

type Listener = () => void;

let current: Settings | null = null;
const listeners = new Set<Listener>();

/** Current preferences (loaded lazily, once). Stable reference between changes, so it suits useSyncExternalStore. */
export function getAudioSettings(): Settings {
  current ??= loadSettings();
  return current;
}

/** Subscribe to preference changes. Returns the unsubscribe function. */
export function subscribeAudioSettings(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Merge a change, persist it and notify listeners. */
export function updateAudioSettings(patch: Partial<Pick<Settings, 'muted' | 'music' | 'sfx'>>): void {
  current = { ...getAudioSettings(), ...patch };
  writeSettings(current);
  listeners.forEach((l) => l());
}
