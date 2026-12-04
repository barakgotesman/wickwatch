import { useSyncExternalStore } from 'react';
import { useSessionSelector } from '@/hooks/useSession';
import { getAudioSettings, subscribeAudioSettings, updateAudioSettings } from '@/services/audioSettings';
import { ProgressBar } from '@/components/ProgressBar';
import { isBossWave, towerMaxHp } from '@/game/engine';
import { t } from '@/i18n';

/** Sound on/off toggle. Stays clickable although the HUD bar ignores pointer events. */
function MuteButton() {
  const muted = useSyncExternalStore(subscribeAudioSettings, () => getAudioSettings().muted);
  return (
    <button
      type="button"
      aria-pressed={muted}
      aria-label={t(muted ? 'hud.soundOff' : 'hud.soundOn')}
      data-testid="mute"
      className="pointer-events-auto absolute right-3 top-[4.5rem] grid h-9 w-9 place-items-center rounded-full bg-black/45 text-base backdrop-blur-sm"
      onClick={() => updateAudioSettings({ muted: !muted })}
    >
      <span aria-hidden>{muted ? '🔇' : '🔊'}</span>
    </button>
  );
}

/** Top bar: coins, wave number, tower health. Re-renders only when a shown value changes. */
export function Hud() {
  const coins = useSessionSelector((s) => Math.floor(s.coins));
  const wave = useSessionSelector((s) => s.wave);
  const hpRatio = useSessionSelector((s) => Math.round((s.towerHp / towerMaxHp(s.upgrades)) * 100) / 100);
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="rounded-xl bg-black/45 px-3 py-1.5 backdrop-blur-sm">
        <div className="text-[10px] uppercase tracking-wider text-amber-200/70">{t('hud.coins')}</div>
        <div className="text-lg font-bold leading-none text-amber-300" data-testid="coins">{coins}</div>
      </div>
      <div className="rounded-xl bg-black/45 px-3 py-1.5 text-center backdrop-blur-sm">
        <div className="text-sm font-semibold text-slate-100" data-testid="wave">{t(isBossWave(wave) ? 'hud.boss' : 'hud.wave', { wave })}</div>
      </div>
      <div className="w-24 rounded-xl bg-black/45 px-3 py-1.5 backdrop-blur-sm">
        <div className="mb-1 text-[10px] uppercase tracking-wider text-rose-200/70">{t('hud.tower')}</div>
        <ProgressBar value={hpRatio} color="bg-rose-400" />
      </div>
      <MuteButton />
    </header>
  );
}
