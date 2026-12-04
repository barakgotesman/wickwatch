import { Cost } from '@/components/Cost';
import { ProgressBar } from '@/components/ProgressBar';
import { CheckIcon, LockIcon, WatchmanIcon } from '@/components/icons';
import { WATCHMAN_ORDER, WATCHMEN } from '@/data/watchmen';
import { useSession, useSessionSelector } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { WatchmanKind } from '@/types/game';

/** Three small bars showing a watchman's rank. */
function RankBars({ rank }: { rank: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`Rank ${rank} of 3`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={`h-1.5 w-3 rounded-sm ${n <= rank ? 'bg-amber-300' : 'bg-white/15'}`} />
      ))}
    </span>
  );
}

/** Hire / train card for one watchman, icon-led. Locked until its unlock wave. */
function WatchmanCard({ kind }: { kind: WatchmanKind }) {
  const session = useSession();
  const def = WATCHMEN[kind];
  const stars = useSessionSelector((s) => s.watchmen.find((w) => w.kind === kind)?.stars ?? 0);
  const coins = useSessionSelector((s) => Math.floor(s.coins));
  const unlocked = useSessionSelector((s) => s.wave >= def.unlockWave);
  const owned = stars > 0;
  const maxed = stars >= 3;
  const cost = owned ? (def.starCosts[stars - 1] ?? 0) : def.hireCost;
  const affordable = unlocked && !maxed && coins >= cost;
  const name = t(`watchman.${kind}` as StringKey);
  const tip = `${name}: ${t(`watchman.${kind}.desc` as StringKey)}`;
  const state = !unlocked ? 'locked' : maxed ? 'max' : owned ? 'train' : 'hire';
  return (
    <button
      type="button"
      data-testid={`watchman-${kind}`}
      data-state={state}
      aria-label={tip}
      title={tip}
      disabled={!affordable}
      onClick={() => session.dispatch({ type: owned ? 'starWatchman' : 'hireWatchman', kind })}
      className={`relative flex h-[96px] w-[78px] shrink-0 flex-col items-center justify-between rounded-2xl border-2 px-1.5 pb-2 pt-2 transition active:scale-90 ${
        affordable ? 'animate-skill-ready border-emerald-300/90 bg-emerald-400/15' : owned ? 'border-white/15 bg-white/5' : 'border-white/10 bg-white/[0.03]'
      }`}
      style={{ '--glow': '#34d399' } as React.CSSProperties}
    >
      <span className={!unlocked ? 'opacity-30 grayscale' : !owned && !affordable ? 'opacity-55' : ''}>
        <WatchmanIcon kind={kind} size={40} />
      </span>
      {!unlocked ? (
        <span className="flex items-center gap-1 text-[12px] font-extrabold text-slate-400">
          <LockIcon size={16} />
          {def.unlockWave}
        </span>
      ) : maxed ? (
        <span className="flex items-center gap-1.5">
          <CheckIcon size={16} />
          <RankBars rank={3} />
        </span>
      ) : (
        <div className="flex w-full flex-col items-center gap-1.5">
          {owned ? <RankBars rank={stars} /> : <span className="h-1.5" />}
          <Cost amount={cost} dim={!affordable} />
          <ProgressBar value={coins / Math.max(1, cost)} color="bg-emerald-400" className="!h-1" />
        </div>
      )}
    </button>
  );
}

/** Cards for every watchman, hired or not. */
export function WatchmanCards() {
  return (
    <>
      {WATCHMAN_ORDER.map((kind) => (
        <WatchmanCard key={kind} kind={kind} />
      ))}
    </>
  );
}
