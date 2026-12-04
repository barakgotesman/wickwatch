import { Cost } from '@/components/Cost';
import { ProgressBar } from '@/components/ProgressBar';
import { UpgradeIcon } from '@/components/icons';
import { UPGRADE_ORDER } from '@/data/upgrades';
import { upgradeCost } from '@/game/engine';
import { useSession, useSessionSelector } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { UpgradeId } from '@/types/game';

/** One purchasable upgrade: big icon, level badge, price chip and a progress bar toward the price. */
function UpgradeButton({ id }: { id: UpgradeId }) {
  const session = useSession();
  const level = useSessionSelector((s) => s.upgrades[id]);
  const cost = upgradeCost(id, level);
  const coins = useSessionSelector((s) => Math.floor(s.coins));
  const affordable = coins >= cost;
  const label = `${t(`upgrade.${id}` as StringKey)}: ${t(`upgrade.${id}.desc` as StringKey)}`;
  return (
    <button
      type="button"
      data-testid={`upgrade-${id}`}
      data-level={level}
      aria-label={`${label} (${t('upgrade.level', { level })})`}
      title={label}
      disabled={!affordable}
      onClick={() => session.dispatch({ type: 'buyUpgrade', id })}
      className={`relative flex h-[96px] w-[78px] shrink-0 flex-col items-center justify-between rounded-2xl border-2 px-1.5 pb-2 pt-2 transition active:scale-90 ${
        affordable ? 'animate-skill-ready border-amber-300/90 bg-amber-400/15' : 'border-white/10 bg-white/5'
      }`}
      style={{ '--glow': '#fbbf24' } as React.CSSProperties}
    >
      <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#0e0c1a] bg-amber-400 px-1 text-[11px] font-black text-[#2b1c05]">{level}</span>
      <span className={affordable ? '' : 'opacity-60'}>
        <UpgradeIcon id={id} size={40} />
      </span>
      <div className="flex w-full flex-col items-center gap-1.5">
        <Cost amount={cost} dim={!affordable} />
        <ProgressBar value={coins / cost} color={affordable ? 'bg-amber-300' : 'bg-amber-500/60'} className="!h-1" />
      </div>
    </button>
  );
}

/** The run upgrades (Flame, Tempo, Ironwork). */
export function UpgradeCards() {
  return (
    <>
      {UPGRADE_ORDER.map((id) => (
        <UpgradeButton key={id} id={id} />
      ))}
    </>
  );
}
