import { useEffect, useRef, useState } from 'react';
import { Cost } from '@/components/Cost';
import { ProgressBar } from '@/components/ProgressBar';
import { CheckIcon, EnemyIcon, ScrollIcon, SkillIcon, UpgradeIcon, WatchmanIcon } from '@/components/icons';
import { TASKS, type TaskDef } from '@/data/tasks';
import { taskClaimed, taskComplete, taskProgress } from '@/game/engine';
import { useSession, useSessionSelector, useSessionState } from '@/hooks/useSession';
import { t } from '@/i18n';
import type { GameState } from '@/types/game';

/** Icon that stands for what a task is about: the unit, Hollow, upgrade or skill involved. */
function TaskGlyph({ task, size = 34 }: { task: TaskDef; size?: number }) {
  const g = task.goal;
  switch (g.kind) {
    case 'kill': return <EnemyIcon kind={g.enemy} size={size} />;
    case 'hire':
    case 'rank': return <WatchmanIcon kind={g.watchman} size={size} />;
    case 'upgrade': return <UpgradeIcon id={g.upgrade} size={size} />;
    case 'skill': return <SkillIcon id={g.skill} size={size} />;
    case 'wave': return <ScrollIcon size={size} />;
  }
}

/** A very short label: "Hire", "Rank 3", "Defeat 40", "Level 5", "Use ×4", "Reach wave 10". */
function taskLabel(task: TaskDef): string {
  const n = task.target;
  switch (task.goal.kind) {
    case 'hire': return t('task.hire');
    case 'rank': return t('task.rank', { n });
    case 'kill': return t('task.kill', { n });
    case 'upgrade': return t('task.upgrade', { n });
    case 'skill': return t('task.skill', { n });
    case 'wave': return t('task.wave', { n });
  }
}

/** Number of finished tasks whose reward has not been collected yet. */
export function claimableCount(state: GameState): number {
  return TASKS.filter((x) => taskComplete(state, x) && !taskClaimed(state, x)).length;
}

/** Sort key: claimable first, then closest to done, claimed last. */
function order(state: GameState, task: TaskDef): number {
  if (taskClaimed(state, task)) return 3;
  if (taskComplete(state, task)) return 0;
  return 1 + (1 - taskProgress(state, task) / task.target);
}

/** One task row: glyph, label, progress and either the reward or a Claim button. */
function TaskRow({ task, state }: { task: TaskDef; state: GameState }) {
  const session = useSession();
  const claimed = taskClaimed(state, task);
  const done = taskComplete(state, task);
  const progress = taskProgress(state, task);
  return (
    <li
      data-testid={`task-${task.id}`}
      data-state={claimed ? 'claimed' : done ? 'ready' : 'open'}
      className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${done && !claimed ? 'border-amber-300/80 bg-amber-400/15' : 'border-white/10 bg-white/5'} ${claimed ? 'opacity-50' : ''}`}
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-black/30">
        <TaskGlyph task={task} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-bold text-slate-100">{taskLabel(task)}</span>
          <span className="text-[11px] font-semibold tabular-nums text-slate-400">{progress}/{task.target}</span>
        </div>
        <ProgressBar value={progress / task.target} color={done ? 'bg-amber-300' : 'bg-sky-400'} />
      </div>
      {claimed ? (
        <CheckIcon size={28} />
      ) : done ? (
        <button
          type="button"
          data-testid={`claim-${task.id}`}
          onClick={() => session.dispatch({ type: 'claimTask', id: task.id })}
          style={{ '--glow': '#fbbf24' } as React.CSSProperties}
          className="animate-skill-ready flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1.5 text-sm font-black text-[#2b1c05] active:scale-90"
        >
          {t('task.claim')}
          <Cost amount={task.reward} className="!bg-white/50 !text-[#2b1c05]" />
        </button>
      ) : (
        <Cost amount={task.reward} dim />
      )}
    </li>
  );
}

/** Bottom sheet listing every task. */
export function TasksPanel({ onClose }: { onClose: () => void }) {
  const state = useSessionState();
  const rows = [...TASKS].sort((a, b) => order(state, a) - order(state, b));
  return (
    <div className="absolute inset-0 z-30 flex items-end bg-black/55" onPointerDown={onClose} role="presentation">
      <section
        data-testid="tasks-panel"
        role="dialog"
        aria-label={t('task.open')}
        className="animate-sheet-up mx-auto flex max-h-[78%] w-full max-w-[480px] flex-col rounded-t-3xl border border-white/10 bg-[#120f22] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <header className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-2"><ScrollIcon size={30} /><span className="text-sm font-bold tabular-nums text-slate-300">{TASKS.filter((x) => taskClaimed(state, x)).length}/{TASKS.length}</span></span>
          <button type="button" data-testid="tasks-close" aria-label={t('task.close')} onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-lg text-slate-200 active:scale-90">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </header>
        <ul className="flex flex-col gap-2 overflow-y-auto">
          {rows.map((task) => (
            <TaskRow key={task.id} task={task} state={state} />
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Scroll button with a bouncing badge when rewards are waiting. */
export function TasksButton({ onOpen }: { onOpen: () => void }) {
  const ready = useSessionSelector(claimableCount);
  const [pulse, setPulse] = useState(false);
  const prev = useRef(ready);
  useEffect(() => {
    // A newly finished task makes the whole button pop so the player notices it.
    if (ready > prev.current) {
      setPulse(true);
      const timer = setTimeout(() => setPulse(false), 900);
      prev.current = ready;
      return () => clearTimeout(timer);
    }
    prev.current = ready;
    return undefined;
  }, [ready]);
  return (
    <button
      type="button"
      data-testid="tasks-open"
      data-ready={ready}
      aria-label={t('task.open')}
      onClick={onOpen}
      className={`relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 bg-gradient-to-b from-white/15 to-black/30 transition active:scale-90 ${ready > 0 ? 'animate-skill-ready border-amber-300' : 'border-white/15'} ${pulse ? 'animate-icon-pop' : ''}`}
      style={{ '--glow': '#fbbf24' } as React.CSSProperties}
    >
      <ScrollIcon size={38} />
      {ready > 0 && <span className="animate-badge-bounce absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[#0e0c1a] bg-amber-400 px-1 text-[12px] font-black text-[#2b1c05]">{ready}</span>}
    </button>
  );
}
