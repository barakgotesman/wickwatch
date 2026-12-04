import { UPGRADE_ORDER } from '@/data/upgrades';
import { ProgressBar } from '@/components/ProgressBar';
import { upgradeCost } from '@/game/engine';
import { useSession, useSessionSelector } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { UpgradeId } from '@/types/game';

/** One purchasable upgrade with its price and a progress bar toward it. */
function UpgradeButton({ id, isNext }: { id: UpgradeId; isNext: boolean }) {
  const session = useSession();
  const level = useSessionSelector((s) => s.upgrades[id]);
  const cost = upgradeCost(id, level);
  const coins = useSessionSelector((s) => Math.floor(s.coins));
  const affordable = coins >= cost;
  return (
    <button
      type="button"
      data-testid={`upgrade-${id}`}
      disabled={!affordable}
      onClick={() => session.dispatch({ type: 'buyUpgrade', id })}
      className={`flex min-h-[72px] flex-1 flex-col justify-between rounded-2xl border px-2.5 py-2 text-left transition active:scale-95 ${
        affordable ? 'border-amber-300/80 bg-amber-400/20 shadow-[0_0_14px_rgba(251,191,36,0.35)]' : 'border-white/10 bg-white/5 opacity-80'
      } ${isNext && !affordable ? 'border-amber-200/30' : ''}`}
    >
      <div className="flex items-baseline justify-between gap-1">
        <span className="text-sm font-semibold text-slate-100">{t(`upgrade.${id}` as StringKey)}</span>
        <span className="text-[10px] text-slate-400">{t('upgrade.level', { level })}</span>
      </div>
      <div className="text-[10px] leading-tight text-slate-400">{t(`upgrade.${id}.desc` as StringKey)}</div>
      <div>
        <div className="mb-1 text-xs font-bold text-amber-300">{cost}</div>
        <ProgressBar value={coins / cost} color={affordable ? 'bg-amber-300' : 'bg-amber-500/60'} />
      </div>
    </button>
  );
}

/** Bottom bar. The upgrade you are closest to afford is outlined so the next goal is always visible. */
export function UpgradeBar() {
  const nextId = useSessionSelector((s) => {
    let best: UpgradeId = UPGRADE_ORDER[0] ?? 'flame';
    let bestRatio = -1;
    for (const id of UPGRADE_ORDER) {
      const ratio = s.coins / upgradeCost(id, s.upgrades[id]);
      if (ratio > bestRatio) {
        bestRatio = ratio;
        best = id;
      }
    }
    return best;
  });
  return (
    <nav className="absolute inset-x-0 bottom-0 z-10 flex gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" aria-label="Upgrades">
      {UPGRADE_ORDER.map((id) => (
        <UpgradeButton key={id} id={id} isNext={id === nextId} />
      ))}
    </nav>
  );
}
