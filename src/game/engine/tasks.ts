import { TASKS, taskById, taskSeries, type TaskDef } from '@/data/tasks';
import type { GameState } from '@/types/game';

/** How far along a task is, clamped to its target. Pure: reads only state. */
export function taskProgress(state: GameState, task: TaskDef): number {
  const g = task.goal;
  let value = 0;
  switch (g.kind) {
    case 'kill': value = state.killsByKind[g.enemy]; break;
    case 'hire': value = state.watchmen.some((w) => w.kind === g.watchman) ? 1 : 0; break;
    case 'rank': value = state.watchmen.find((w) => w.kind === g.watchman)?.stars ?? 0; break;
    case 'upgrade': value = state.upgrades[g.upgrade]; break;
    case 'skill': value = state.skillUses[g.skill]; break;
    case 'wave': value = state.bestWave; break;
  }
  return Math.min(task.target, value);
}

/** Whether the goal is met (claimed or not). */
export function taskComplete(state: GameState, task: TaskDef): boolean {
  return taskProgress(state, task) >= task.target;
}

/** Whether the reward has been collected. */
export function taskClaimed(state: GameState, task: TaskDef): boolean {
  return state.claimedTasks.includes(task.id);
}

/** Pay a finished, unclaimed task. Returns the new state and the reward, or null when it cannot be claimed. */
export function claimTask(state: GameState, id: string): { readonly state: GameState; readonly reward: number } | null {
  const task = taskById(id);
  if (!task || taskClaimed(state, task) || !taskComplete(state, task)) return null;
  return { state: { ...state, coins: state.coins + task.reward, claimedTasks: [...state.claimedTasks, task.id] }, reward: task.reward };
}

/**
 * The tasks worth showing: for each series (e.g. Flame levels, wave milestones) only the next
 * unclaimed one, so earlier levels disappear once claimed and later ones stay hidden until reached.
 */
export function visibleTasks(state: GameState): readonly TaskDef[] {
  const seen = new Set<string>();
  const out: TaskDef[] = [];
  for (const task of TASKS) {
    if (taskClaimed(state, task)) continue;
    const series = taskSeries(task);
    if (seen.has(series)) continue;
    seen.add(series);
    out.push(task);
  }
  return out;
}
