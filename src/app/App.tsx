import { useEffect, useMemo, useState } from 'react';
import { BattleScreen } from '@/features/battle/BattleScreen';
import { SessionProvider } from '@/hooks/useSession';
import { t } from '@/i18n';
import { bootSession, startAutosave } from './autosave';

/** App shell: boots the session once, wires autosave, shows save problems readably. */
export function App() {
  const boot = useMemo(() => bootSession(), []);
  const [notice, setNotice] = useState<string | null>(boot.load.status === 'corrupt' ? boot.load.message : null);

  useEffect(() => startAutosave(boot.session, () => setNotice(t('save.unavailable'))), [boot.session]);

  return (
    <SessionProvider session={boot.session}>
      <BattleScreen />
      {notice && (
        <div role="alert" className="fixed inset-x-3 top-16 z-20 mx-auto max-w-[456px] rounded-xl border border-rose-300/40 bg-rose-950/90 p-3 text-sm text-rose-100">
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
