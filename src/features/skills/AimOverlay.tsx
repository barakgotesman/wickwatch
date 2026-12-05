import { FIELD } from '@/data/balance';
import { SKILL_COLOR, SkillIcon } from '@/components/icons';
import { useSession } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { SkillId } from '@/types/game';

/**
 * Transparent layer over the battlefield while a targeted skill is armed. Converts
 * the tap into field coordinates (the canvas is scaled to cover the area and centred) and sends it as a command.
 */
export function AimOverlay({ skill, onDone }: { skill: SkillId; onDone: () => void }) {
  const session = useSession();
  const place = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    // The canvas fills the area and crops the field's edges (envelop), so the larger ratio applies.
    const scale = Math.max(box.width / FIELD.width, box.height / FIELD.height);
    const offX = (box.width - FIELD.width * scale) / 2;
    const offY = (box.height - FIELD.height * scale) / 2;
    const x = (e.clientX - box.left - offX) / scale;
    const y = (e.clientY - box.top - offY) / scale;
    session.dispatch({ type: 'useSkill', id: skill, x, y });
    onDone();
  };
  const name = t(`skill.${skill}` as StringKey);
  return (
    <div data-testid="aim-overlay" className="absolute inset-0 z-20 cursor-crosshair bg-sky-300/10" onPointerDown={place} role="button" aria-label={t('skill.aim', { name })}>
      <div className="pointer-events-none mt-16 flex justify-center">
        <span className="flex animate-pulse items-center gap-2 rounded-full bg-black/60 px-3 py-1.5 ring-2" style={{ '--tw-ring-color': SKILL_COLOR[skill] } as React.CSSProperties}>
          <SkillIcon id={skill} size={28} />
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="#bfe6ff" strokeWidth="2" /><path d="M12 1v6M12 17v6M1 12h6M17 12h6" stroke="#bfe6ff" strokeWidth="2" strokeLinecap="round" /></svg>
        </span>
      </div>
    </div>
  );
}
