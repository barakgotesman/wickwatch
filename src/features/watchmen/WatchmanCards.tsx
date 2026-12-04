import { WATCHMAN_ORDER, WATCHMEN } from '@/data/watchmen';
import { ProgressBar } from '@/components/ProgressBar';
import { useSession, useSessionSelector } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { WatchmanKind } from '@/types/game';

/** Hire / train card for one watchman. Locked until its unlock wave. */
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
  const act = () => session.dispatch({ type: owned ? 'starWatchman' : 'hireWatchman', kind });
  return (
    <button
      type="button"
      data-testid={`watchman-${kind}`}
      disabled={!affordable}
      onClick={act}
      title={t(`watchman.${kind}.desc` as StringKey)}
      className={`flex min-h-[76px] w-[124px] shrink-0 flex-col justify-between rounded-2xl border px-2.5 py-2 text-left transition active:scale-95 ${
        affordable ? 'border-emerald-300/80 bg-emerald-400/15 shadow-[0_0_14px_rgba(52,211,153,0.3)]' : 'border-white/10 bg-white/5'
      } ${!unlocked ? 'opacity-50' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-1">
        <span className="text-sm font-semibold text-slate-100">{t(`watchman.${kind}` as StringKey)}</span>
        <span className="flex gap-0.5" role="img" aria-label={`Rank ${stars} of 3`}>
          {[1, 2, 3].map((rank) => (
            <span key={rank} className={`h-1.5 w-3 rounded-sm ${rank <= stars ? 'bg-amber-300' : 'bg-white/15'}`} />
          ))}
        </span>
      </div>
      <div className="text-[10px] leading-tight text-slate-400">{t(`watchman.${kind}.desc` as StringKey)}</div>
      {!unlocked ? (
        <div className="text-[11px] font-semibold text-slate-400">{t('watchman.locked', { wave: def.unlockWave })}</div>
      ) : maxed ? (
        <div className="text-[11px] font-semibold text-emerald-300">{t('watchman.max')}</div>
      ) : (
        <div>
          <div className="mb-1 text-xs font-bold text-emerald-300">
            {t(owned ? 'watchman.star' : 'watchman.hire')} · {cost}
          </div>
          <ProgressBar value={coins / Math.max(1, cost)} color="bg-emerald-400" />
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
