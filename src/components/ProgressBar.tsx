/** Thin horizontal progress bar. `value` is 0..1. */
export function ProgressBar({ value, className = '', color = 'bg-amber-400' }: { value: number; className?: string; color?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-white/10 ${className}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-[width] duration-150 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
