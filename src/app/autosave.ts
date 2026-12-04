import { fromSave, loadSave, toSave, writeSave, type LoadResult } from '@/storage/save';
import type { GameSession } from '@/game/session/session';
import { createSession } from '@/game/session/session';

/** Notified when persistence fails so the UI can say so instead of failing silently. */
export type SaveFailureListener = () => void;

/** Load the save (if any) into a new session. Returns the session and what the load found. */
export function bootSession(): { session: GameSession; load: LoadResult } {
  const load = loadSave();
  const session = createSession();
  if (load.status === 'ok') session.reset(fromSave(load.save));
  return { session, load };
}

/**
 * Persist progress at natural checkpoints: wave cleared, upgrade bought, tab hidden.
 * Returns a cleanup function that removes every listener.
 */
export function startAutosave(session: GameSession, onFailure: SaveFailureListener): () => void {
  const save = () => {
    if (!writeSave(toSave(session.getState(), Date.now()))) onFailure();
  };
  const off = session.subscribeEvents((e) => {
    if (e.type === 'waveCleared' || e.type === 'upgradeBought' || e.type === 'watchmanHired' || e.type === 'watchmanStarred') save();
  });
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') save();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', save);
  return () => {
    off();
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', save);
  };
}

/** Write the current state to storage right now. Returns false when storage refuses. */
export function saveNow(session: GameSession): boolean {
  return writeSave(toSave(session.getState(), Date.now()));
}
