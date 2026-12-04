import { createContext, useContext } from 'react';

/** Lets any screen show the app-wide notice banner (used for save problems). */
export const NoticeContext = createContext<(message: string) => void>(() => undefined);

/** Returns a function that shows a notice banner. */
export function useNotice(): (message: string) => void {
  return useContext(NoticeContext);
}
