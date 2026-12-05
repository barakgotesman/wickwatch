import { useEffect, useRef, useState } from 'react';
import { Cost } from '@/components/Cost';
import { ProgressBar } from '@/components/ProgressBar';
import { CheckIcon, EnemyIcon, ScrollIcon, SkillIcon, UpgradeIcon, WatchmanIcon } from '@/components/icons';
import { TASKS, type TaskDef } from '@/data/tasks';
import { taskClaimed, taskComplete, taskProgress, visibleTasks } from '@/game/engine';
import { useSession, useSessionSelector, useSessionState } from '@/hooks/useSession';
import { t, type StringKey } from '@/i18n';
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

/** A full sentence saying exactly what to do, e.g. "Train the Moth Hunter to rank 3". */
function taskLabel(task: TaskDef): string {
  const n = task.target;
  const g = task.goal;
  switch (g.kind) {
    case 'hire': return t('task.hire', { name: t(`watchman.${g.watchman}` as StringKey) });
    case 'rank': return t('task.rank', { name: t(`watchman.${g.watchman}` as StringKey), n });
    case 'kill': return n === 1 ? t('task.killOne', { name: t(`enemy.${g.enemy}` as StringKey) }) : t('task.kill', { n, name: t(`enemy.${g.enemy}` as StringKey) });
    case 'upgrade': return t('task.upgrade', { name: t(`upgrade.${g.upgrade}` as StringKey), n });
    case 'skill': return t('task.skill', { name: t(`skill.${g.skill}` as StringKey), n });
    case 'wave': return t('task.wave', { n });
  }
}

/** Number of shown tasks that are finished and waiting to be claimed. */
export function claimableCount(state: GameState): number {
  return visibleTasks(state).filter((x) => taskComplete(state, x)).length;
}

/** Sort key: claimable first, then closest to done. */
function order(state: GameState, task: TaskDef): number {
  if (taskComplete(state, task)) return 0;
  return 1 + (1 - taskProgress(state, task) / task.target);
}

/** One task row: glyph, label, progress and either the reward or a Claim button. */
function TaskRow({ task, state }: { task: TaskDef; state: GameState }) {
  const session = useSession();
  const done = taskComplete(state, task);
  const progress = taskProgress(state, task);
  return (
    <li
      data-testid={`task-${task.id}`}
      data-state={done ? 'ready' : 'open'}
      className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${done ? 'border-amber-300/80 bg-amber-400/15' : 'border-white/10 bg-white/5'}`}
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-black/30">
        <TaskGlyph task={task} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-start justify-between gap-2">
          <span className="text-sm font-bold leading-tight text-slate-100">{taskLabel(task)}</span>
          <span className="shrink-0 pt-0.5 text-[11px] font-semibold tabular-nums text-slate-400">{progress}/{task.target}</span>
        </div>
        <ProgressBar value={progress / task.target} color={done ? 'bg-amber-300' : 'bg-sky-400'} />
      </div>
      {done ? (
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
  const rows = [...visibleTasks(state)].sort((a, b) => order(state, a) - order(state, b));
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
        {rows.length === 0 && (
          <p data-testid="tasks-all-done" className="flex items-center gap-2 rounded-2xl bg-white/5 p-4 text-sm text-slate-200"><CheckIcon size={28} />{t('task.all')}</p>
        )}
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
      className={`pointer-events-auto absolute right-3 top-[7.5rem] z-10 grid h-9 w-9 place-items-center rounded-full bg-black/45 backdrop-blur-sm transition active:scale-90 ${ready > 0 ? 'animate-skill-ready ring-2 ring-amber-300' : ''} ${pulse ? 'animate-icon-pop' : ''}`}
      style={{ '--glow': '#fbbf24' } as React.CSSProperties}
    >
      <ScrollIcon size={22} />
      {ready > 0 && <span className="animate-badge-bounce absolute -left-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[#0e0c1a] bg-amber-400 px-0.5 text-[10px] font-black text-[#2b1c05]">{ready}</span>}
    </button>
  );
}
