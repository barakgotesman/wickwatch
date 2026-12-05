import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { SKILL_COLOR, SkillIcon } from '@/components/icons';
import { SKILLS, SKILL_SLOTS } from '@/data/skills';
import { useSession, useSessionSelector } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
import type { SkillId } from '@/types/game';

/**
 * One equipped skill slot, icon only: the slot's background fills with the skill colour as it recharges, the ring glows when ready,
 * and a burst ring flies outward when the skill fires. Targeted skills arm the aim overlay.
 */
function SkillSlot({ slot, aiming, onAim }: { slot: number; aiming: SkillId | null; onAim: (id: SkillId | null) => void }) {
  const session = useSession();
  const id = useSessionSelector((s) => s.equipped[slot] ?? null);
  const remaining = useSessionSelector((s) => (id ? Math.round(s.skills[id] * 10) / 10 : 0));
  const ready = remaining === 0;
  const [burst, setBurst] = useState(0);
  const wasReady = useRef(ready);
  useEffect(() => {
    // ready -> cooling means the skill just fired: replay the burst animation.
    if (wasReady.current && !ready) setBurst((n) => n + 1);
    wasReady.current = ready;
  }, [ready]);

  if (!id) {
    return <div className="h-16 min-w-0 flex-1 basis-0 rounded-2xl border border-dashed border-white/10 bg-white/[0.03]" aria-label={t('skill.empty')} />;
  }
  const def = SKILLS[id];
  const color = SKILL_COLOR[id];
  const armed = aiming === id;
  const charged = Math.round((1 - remaining / def.cooldown) * 100); // how full the slot is, 0..100
  const press = () => {
    if (!ready) return;
    if (def.targeted) onAim(armed ? null : id);
    else session.dispatch({ type: 'useSkill', id });
  };
  return (
    <button
      type="button"
      data-testid={`skill-${id}`}
      aria-label={t(`skill.${id}` as StringKey)}
      title={t(`skill.${id}` as StringKey)}
      aria-pressed={armed}
      disabled={!ready}
      onClick={press}
      style={{ '--glow': color, borderColor: ready || armed ? color : 'rgba(255,255,255,0.12)' } as CSSProperties}
      className={`relative h-16 min-w-0 flex-1 basis-0 overflow-visible rounded-2xl border-2 bg-gradient-to-b from-white/15 to-black/30 transition active:scale-90 ${ready ? 'animate-skill-ready' : ''} ${armed ? 'scale-105 ring-2 ring-sky-300' : ''}`}
    >
      {/* The cooldown is the slot's own background filling up from the bottom in the skill colour. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[0.85rem]">
        <span
          className="absolute inset-x-0 bottom-0 transition-[height] duration-200 ease-linear"
          style={{ height: `${ready ? 100 : charged}%`, background: `linear-gradient(to top, ${color}${ready ? '55' : '88'}, ${color}22)` }}
        />
      </span>
      {burst > 0 && <span key={burst} className="animate-skill-burst pointer-events-none absolute inset-0 rounded-2xl border-4" style={{ borderColor: color }} />}
      <span className={`relative grid h-full place-items-center ${ready ? '' : 'opacity-60 saturate-50'}`}>
        <span key={`i${burst}`} className={burst > 0 ? 'animate-icon-pop' : ''}>
          <SkillIcon id={id} size={38} />
        </span>
      </span>
    </button>
  );
}

/** Row of three equipped skill slots. */
export function SkillBar({ aiming, onAim }: { aiming: SkillId | null; onAim: (id: SkillId | null) => void }) {
  return (
    <>
      {Array.from({ length: SKILL_SLOTS }, (_, slot) => (
        <SkillSlot key={slot} slot={slot} aiming={aiming} onAim={onAim} />
      ))}
    </>
  );
}
