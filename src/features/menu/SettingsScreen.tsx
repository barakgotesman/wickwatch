import { useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { saveNow } from '@/app/autosave';
import { useNotice } from '@/app/notice';
import { ROUTES } from '@/app/routes';
import { createInitialState } from '@/game/engine';
import { useSession } from '@/hooks/useSession';
import { SoundIcon } from '@/components/icons';
import { t } from '@/i18n';
import { playClick } from '@/services/menuAudio';
import { getAudioSettings, subscribeAudioSettings, updateAudioSettings } from '@/services/audioSettings';
import { MenuScreen } from './MenuScreen';

/** A labelled 0..100 slider that writes straight to the shared audio settings. */
function Slider({ label, value, onChange, testId }: { label: string; value: number; onChange: (v: number) => void; testId: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-sm font-bold text-slate-100">
        {label}
        <span className="tabular-nums text-amber-200">{Math.round(value * 100)}</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        data-testid={testId}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={playClick}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-400"
      />
    </label>
  );
}

/** Sound settings and a two-step "erase progress" control. */
export function SettingsScreen() {
  const session = useSession();
  const navigate = useNavigate();
  const notice = useNotice();
  /** Start a fresh run and save it at once. */
  const erase = () => {
    session.reset(createInitialState());
    if (!saveNow(session)) notice(t('save.unavailable'));
    navigate(ROUTES.menu);
  };
  const settings = useSyncExternalStore(subscribeAudioSettings, getAudioSettings);
  const [confirming, setConfirming] = useState(false);
  return (
    <MenuScreen title={t('menu.settings')} testId="settings">
      <section className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-black/45 p-4 backdrop-blur-sm">
        <button
          type="button"
          data-testid="settings-mute"
          aria-pressed={settings.muted}
          onClick={() => updateAudioSettings({ muted: !settings.muted })}
          className={`flex items-center justify-between rounded-xl border-2 px-3 py-2.5 text-sm font-bold active:scale-95 ${settings.muted ? 'border-rose-400/70 bg-rose-500/15 text-rose-100' : 'border-emerald-300/60 bg-emerald-400/10 text-emerald-100'}`}
        >
          <span className="flex items-center gap-2"><SoundIcon muted={settings.muted} size={26} />{t(settings.muted ? 'settings.soundOff' : 'settings.soundOn')}</span>
          <span className={`h-6 w-11 rounded-full p-0.5 transition ${settings.muted ? 'bg-white/20' : 'bg-emerald-400'}`}>
            <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${settings.muted ? '' : 'translate-x-5'}`} />
          </span>
        </button>
        <Slider label={t('settings.music')} value={settings.music} onChange={(music) => updateAudioSettings({ music })} testId="settings-music" />
        <Slider label={t('settings.sfx')} value={settings.sfx} onChange={(sfx) => updateAudioSettings({ sfx })} testId="settings-sfx" />
      </section>
      <section className="rounded-2xl border border-rose-400/25 bg-black/45 p-4 backdrop-blur-sm">
        <p className="mb-3 text-[13px] text-slate-300">{t('settings.eraseInfo')}</p>
        {confirming ? (
          <div className="flex gap-2">
            <button type="button" data-testid="settings-erase-confirm" onClick={() => { setConfirming(false); erase(); }} className="flex-1 rounded-xl bg-rose-500 py-2.5 text-sm font-extrabold text-white active:scale-95">{t('settings.eraseConfirm')}</button>
            <button type="button" data-testid="settings-erase-cancel" onClick={() => setConfirming(false)} className="flex-1 rounded-xl bg-white/10 py-2.5 text-sm font-bold text-slate-100 active:scale-95">{t('settings.cancel')}</button>
          </div>
        ) : (
          <button type="button" data-testid="settings-erase" onClick={() => setConfirming(true)} className="w-full rounded-xl border-2 border-rose-400/60 py-2.5 text-sm font-bold text-rose-200 active:scale-95">{t('settings.erase')}</button>
        )}
      </section>
      <p className="mt-auto text-center text-[11px] text-slate-500">{t('settings.saved')}</p>
    </MenuScreen>
  );
}
