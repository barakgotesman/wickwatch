import { FIELD } from '@/data/balance';
import { useSession } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { SkillId } from '@/types/game';

/**
 * Transparent layer over the battlefield while a targeted skill is armed. Converts
 * the tap into field coordinates (the canvas is letterboxed to fit) and sends it as a command.
 */
export function AimOverlay({ skill, onDone }: { skill: SkillId; onDone: () => void }) {
  const session = useSession();
  const place = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const scale = Math.min(box.width / FIELD.width, box.height / FIELD.height);
    const offX = (box.width - FIELD.width * scale) / 2;
    const offY = (box.height - FIELD.height * scale) / 2;
    const x = (e.clientX - box.left - offX) / scale;
    const y = (e.clientY - box.top - offY) / scale;
    session.dispatch({ type: 'useSkill', id: skill, x, y });
    onDone();
  };
  return (
    <div data-testid="aim-overlay" className="absolute inset-0 z-20 cursor-crosshair bg-sky-300/10" onPointerDown={place} role="button" aria-label={t('skill.aim', { name: t(`skill.${skill}` as StringKey) })}>
      <div className="pointer-events-none mt-14 text-center text-sm font-semibold text-sky-100">{t('skill.aim', { name: t(`skill.${skill}` as StringKey) })}</div>
    </div>
  );
}
