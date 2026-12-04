import { useSyncExternalStore } from 'react';
import { ProgressBar } from '@/components/ProgressBar';
import { CoinIcon, MoonIcon, SkullIcon, SoundIcon, TowerIcon } from '@/components/icons';
import { isBossWave, towerMaxHp } from '@/game/engine';
import { useSessionSelector } from '@/hooks/useSession';
import { t } from '@/i18n';
import { getAudioSettings, subscribeAudioSettings, updateAudioSettings } from '@/services/audioSettings';

/** Sound on/off toggle. Stays clickable although the HUD bar ignores pointer events. */
function MuteButton() {
  const muted = useSyncExternalStore(subscribeAudioSettings, () => getAudioSettings().muted);
  return (
    <button
      type="button"
      aria-pressed={muted}
      aria-label={t(muted ? 'hud.soundOff' : 'hud.soundOn')}
      data-testid="mute"
      className="pointer-events-auto absolute right-3 top-[4.5rem] grid h-9 w-9 place-items-center rounded-full bg-black/45 backdrop-blur-sm"
      onClick={() => updateAudioSettings({ muted: !muted })}
    >
      <SoundIcon muted={muted} size={22} />
    </button>
  );
}

/** Top bar: coins, wave number and tower health, all icon-led. Re-renders only when a shown value changes. */
export function Hud() {
  const coins = useSessionSelector((s) => Math.floor(s.coins));
  const wave = useSessionSelector((s) => s.wave);
  const hpRatio = useSessionSelector((s) => Math.round((s.towerHp / towerMaxHp(s.upgrades)) * 100) / 100);
  const boss = isBossWave(wave);
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center gap-1.5 rounded-full bg-black/50 py-1 pl-1.5 pr-3.5 backdrop-blur-sm" role="status" aria-label={t('hud.coins')}>
        <CoinIcon size={26} />
        <span className="text-lg font-extrabold leading-none text-amber-300" data-testid="coins">{coins}</span>
      </div>
      <div
        className={`flex items-center gap-1.5 rounded-full px-3.5 py-1 backdrop-blur-sm ${boss ? 'bg-fuchsia-900/60 ring-1 ring-fuchsia-300/60' : 'bg-black/50'}`}
        role="status"
        aria-label={t(boss ? 'hud.boss' : 'hud.wave', { wave })}
      >
        {boss ? <SkullIcon size={24} /> : <MoonIcon size={24} />}
        <span className="text-lg font-extrabold leading-none text-slate-100" data-testid="wave">{wave}</span>
      </div>
      <div className="flex w-28 items-center gap-1.5 rounded-full bg-black/50 py-1 pl-1.5 pr-3 backdrop-blur-sm" role="status" aria-label={t('hud.tower')}>
        <TowerIcon size={26} />
        <ProgressBar value={hpRatio} color={hpRatio < 0.3 ? 'bg-rose-500' : 'bg-rose-400'} />
      </div>
      <MuteButton />
    </header>
  );
}
