import { SKILLS, SKILL_SLOTS } from '@/data/skills';
import { useSession, useSessionSelector } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { SkillId } from '@/types/game';

/** One equipped skill slot: shows cooldown, glows when ready. Targeted skills arm the aim overlay. */
function SkillSlot({ slot, aiming, onAim }: { slot: number; aiming: SkillId | null; onAim: (id: SkillId | null) => void }) {
  const session = useSession();
  const id = useSessionSelector((s) => s.equipped[slot] ?? null);
  const cooldown = useSessionSelector((s) => (id ? Math.ceil(s.skills[id]) : 0));
  if (!id) {
    return <div className="flex min-h-[52px] flex-1 items-center justify-center rounded-2xl border border-dashed border-white/10 text-[11px] text-slate-500">{t('skill.empty')}</div>;
  }
  const def = SKILLS[id];
  const ready = cooldown === 0;
  const armed = aiming === id;
  const press = () => {
    if (!ready) return;
    if (def.targeted) onAim(armed ? null : id);
    else session.dispatch({ type: 'useSkill', id });
  };
  return (
    <button
      type="button"
      data-testid={`skill-${id}`}
      aria-pressed={armed}
      disabled={!ready}
      onClick={press}
      className={`relative min-h-[52px] flex-1 overflow-hidden rounded-2xl border px-2 py-1.5 text-center text-xs font-semibold transition active:scale-95 ${
        armed ? 'border-sky-300 bg-sky-400/25 text-sky-100' : ready ? 'border-amber-300/80 bg-amber-400/20 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.35)]' : 'border-white/10 bg-white/5 text-slate-400'
      }`}
    >
      {t(`skill.${id}` as StringKey)}
      {!ready && <span className="absolute inset-x-0 bottom-0.5 text-[11px] font-bold text-slate-300">{cooldown}s</span>}
    </button>
  );
}

/** Row of three equipped skill slots. */
export function SkillBar({ aiming, onAim }: { aiming: SkillId | null; onAim: (id: SkillId | null) => void }) {
  return (
    <div className="flex gap-2" aria-label="Skills">
      {Array.from({ length: SKILL_SLOTS }, (_, slot) => (
        <SkillSlot key={slot} slot={slot} aiming={aiming} onAim={onAim} />
      ))}
    </div>
  );
}
