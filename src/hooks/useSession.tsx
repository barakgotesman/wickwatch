import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { GameSession } from '@/game/session/session';
import type { GameState } from '@/types/game';

const SessionContext = createContext<GameSession | null>(null);

/** Provides the one game session to the React tree. */
export function SessionProvider({ session, children }: { session: GameSession; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

/** The session itself, for dispatching commands. */
export function useSession(): GameSession {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession must be used inside <SessionProvider>');
  return s;
}

/**
 * Read a narrow slice of state. The selector should return a primitive (or a value
 * stable between calls) so React only re-renders when that slice really changes.
 */
export function useSessionSelector<T>(selector: (state: GameState) => T): T {
  const session = useSession();
  const getSnapshot = () => selector(session.getState());
  return useSyncExternalStore(session.subscribe, getSnapshot, getSnapshot);
}

/** The whole state, for panels that need many fields. Updates at the session's throttled rate (about 10/s). */
export function useSessionState(): GameState {
  const session = useSession();
  return useSyncExternalStore(session.subscribe, session.getState, session.getState);
}
