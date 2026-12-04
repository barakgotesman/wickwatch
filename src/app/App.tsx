import { useEffect, useMemo, useState } from 'react';
import { createInitialState } from '@/game/engine';
import { BattleScreen } from '@/features/battle/BattleScreen';
import { HowToPlay } from '@/features/menu/HowToPlay';
import { MainMenu, type MenuTarget } from '@/features/menu/MainMenu';
import { SettingsScreen } from '@/features/menu/SettingsScreen';
import { SessionProvider } from '@/hooks/useSession';
import { t } from '@/i18n';
import { toSave, writeSave } from '@/storage/save';
import { bootSession, startAutosave } from './autosave';

/** Which screen is showing. */
type Screen = 'menu' | MenuTarget;

/** App shell: boots the session once, wires autosave, routes between menu screens and the game, shows save problems readably. */
export function App() {
  const boot = useMemo(() => bootSession(), []);
  const [notice, setNotice] = useState<string | null>(boot.load.status === 'corrupt' ? boot.load.message : null);
  const [screen, setScreen] = useState<Screen>('menu');

  useEffect(() => startAutosave(boot.session, () => setNotice(t('save.unavailable'))), [boot.session]);

  /** Leave the game for the menu, saving first so nothing is lost. */
  const toMenu = () => {
    if (!writeSave(toSave(boot.session.getState(), Date.now()))) setNotice(t('save.unavailable'));
    setScreen('menu');
  };
  /** Erase progress: fresh run, saved at once. */
  const erase = () => {
    boot.session.reset(createInitialState());
    if (!writeSave(toSave(boot.session.getState(), Date.now()))) setNotice(t('save.unavailable'));
    setScreen('menu');
  };

  return (
    <SessionProvider session={boot.session}>
      {screen === 'menu' && <MainMenu onSelect={setScreen} />}
      {screen === 'howto' && <HowToPlay onBack={() => setScreen('menu')} />}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('menu')} onErase={erase} />}
      {screen === 'play' && <BattleScreen onMenu={toMenu} />}
      {notice && (
        <div role="alert" className="fixed inset-x-3 top-16 z-50 mx-auto max-w-[456px] rounded-xl border border-rose-300/40 bg-rose-950/90 p-3 text-sm text-rose-100">
          <div className="font-semibold">{t('save.corrupt')}</div>
          <p className="mt-1 text-rose-200/90">{notice}</p>
          <button type="button" className="mt-2 rounded-lg bg-white/10 px-3 py-1 text-xs" onClick={() => setNotice(null)}>
            {t('save.dismiss')}
          </button>
        </div>
      )}
    </SessionProvider>
  );
}
