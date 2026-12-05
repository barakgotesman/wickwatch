import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { IconDefs } from '@/components/icons';
import { BattleScreen } from '@/features/battle/BattleScreen';
import { HowToPlay } from '@/features/menu/HowToPlay';
import { MainMenu } from '@/features/menu/MainMenu';
import { SettingsScreen } from '@/features/menu/SettingsScreen';
import { SessionProvider } from '@/hooks/useSession';
import { t } from '@/i18n';
import { music } from '@/services/music';
import { bootSession, startAutosave } from './autosave';
import { NoticeContext } from './notice';
import { ROUTES } from './routes';

/**
 * Keeps one soundtrack running for the whole app. It sits above the router, so changing screens
 * never restarts the music. The first real tap or key press anywhere unlocks browser audio (retried until it works).
 */
function MusicHost() {
  useEffect(() => {
    music.setTrack('music_night');
    // Browsers only count some events as a gesture for audio (touch needs touchend/click, not
    // pointerdown), so keep trying on each of them until the context is really running.
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    const unlock = (): void => {
      music.unlock();
      // resume() settles asynchronously: check a moment later before dropping the listeners.
      window.setTimeout(() => {
        if (music.isRunning()) events.forEach((e) => window.removeEventListener(e, unlock));
      }, 300);
    };
    events.forEach((e) => window.addEventListener(e, unlock));
    return () => events.forEach((e) => window.removeEventListener(e, unlock));
  }, []);
  return null;
}

/** App shell: boots the session once, wires autosave and routing, and shows save problems readably. */
export function App() {
  const boot = useMemo(() => bootSession(), []);
  const [notice, setNotice] = useState<string | null>(boot.load.status === 'corrupt' ? boot.load.message : null);

  useEffect(() => startAutosave(boot.session, () => setNotice(t('save.unavailable'))), [boot.session]);

  return (
    <SessionProvider session={boot.session}>
      <NoticeContext.Provider value={setNotice}>
        <IconDefs />
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <MusicHost />
          <Routes>
            <Route path={ROUTES.menu} element={<MainMenu />} />
            <Route path={ROUTES.howto} element={<HowToPlay />} />
            <Route path={ROUTES.settings} element={<SettingsScreen />} />
            <Route path={ROUTES.play} element={<BattleScreen />} />
            <Route path="*" element={<Navigate to={ROUTES.menu} replace />} />
          </Routes>
        </BrowserRouter>
        {notice && (
          <div role="alert" className="fixed inset-x-3 top-16 z-50 mx-auto max-w-[456px] rounded-xl border border-rose-300/40 bg-rose-950/90 p-3 text-sm text-rose-100">
            <div className="font-semibold">{t('save.corrupt')}</div>
            <p className="mt-1 text-rose-200/90">{notice}</p>
            <button type="button" className="mt-2 rounded-lg bg-white/10 px-3 py-1 text-xs" onClick={() => setNotice(null)}>
              {t('save.dismiss')}
            </button>
          </div>
        )}
      </NoticeContext.Provider>
    </SessionProvider>
  );
}
