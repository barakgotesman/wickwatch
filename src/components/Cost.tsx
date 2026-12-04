import { CoinIcon } from './icons';

/** A price or reward: coin icon plus amount. Tinted when the player cannot afford it. */
export function Cost({ amount, dim = false, className = '' }: { amount: number; dim?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-black/45 py-0.5 pl-1 pr-2 text-[12px] font-extrabold leading-none ${dim ? 'text-slate-400' : 'text-amber-200'} ${className}`}>
      <CoinIcon size={15} />
      {amount}
    </span>
  );
}
