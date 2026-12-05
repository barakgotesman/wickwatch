import type { EnemyKind, SkillId, UpgradeId, WatchmanKind } from '@/types/game';

/** What a task measures. */
export type TaskGoal =
  | { readonly kind: 'kill'; readonly enemy: EnemyKind }
  | { readonly kind: 'hire'; readonly watchman: WatchmanKind }
  | { readonly kind: 'rank'; readonly watchman: WatchmanKind }
  | { readonly kind: 'upgrade'; readonly upgrade: UpgradeId }
  | { readonly kind: 'skill'; readonly skill: SkillId }
  | { readonly kind: 'wave' };

/** A goal with a target amount and an extra-coin reward. */
export interface TaskDef {
  readonly id: string;
  readonly goal: TaskGoal;
  readonly target: number;
  /** Coins paid when the player claims it. */
  readonly reward: number;
}

/** Shorthand builder so the table below stays readable. */
const task = (id: string, goal: TaskGoal, target: number, reward: number): TaskDef => ({ id, goal, target, reward });

/** Every task, grouped by what they teach: units, Hollow, upgrades, skills, waves. Numbers are starting points. */
export const TASKS: readonly TaskDef[] = [
  // Watchmen: hire each, then reach rank 3.
  task('hire-bellringer', { kind: 'hire', watchman: 'bellringer' }, 1, 30),
  task('hire-mothHunter', { kind: 'hire', watchman: 'mothHunter' }, 1, 60),
  task('hire-tinker', { kind: 'hire', watchman: 'tinker' }, 1, 100),
  task('hire-chandler', { kind: 'hire', watchman: 'chandler' }, 1, 150),
  task('rank-lamplighter', { kind: 'rank', watchman: 'lamplighter' }, 3, 80),
  task('rank-bellringer', { kind: 'rank', watchman: 'bellringer' }, 3, 140),
  task('rank-mothHunter', { kind: 'rank', watchman: 'mothHunter' }, 3, 260),
  task('rank-tinker', { kind: 'rank', watchman: 'tinker' }, 3, 400),
  task('rank-chandler', { kind: 'rank', watchman: 'chandler' }, 3, 600),
  // Hollow: put down each kind.
  task('kill-shambler', { kind: 'kill', enemy: 'shambler' }, 40, 40),
  task('kill-skitter', { kind: 'kill', enemy: 'skitter' }, 30, 60),
  task('kill-bulwark', { kind: 'kill', enemy: 'bulwark' }, 10, 90),
  task('kill-gloamMoth', { kind: 'kill', enemy: 'gloamMoth' }, 15, 120),
  task('kill-snuffer', { kind: 'kill', enemy: 'snuffer' }, 8, 150),
  task('kill-mourner', { kind: 'kill', enemy: 'mourner' }, 6, 200),
  task('kill-longNight', { kind: 'kill', enemy: 'longNight' }, 1, 300),
  // Upgrades: two milestones each.
  task('flame-5', { kind: 'upgrade', upgrade: 'flame' }, 5, 50),
  task('flame-12', { kind: 'upgrade', upgrade: 'flame' }, 12, 250),
  task('tempo-5', { kind: 'upgrade', upgrade: 'tempo' }, 5, 50),
  task('tempo-12', { kind: 'upgrade', upgrade: 'tempo' }, 12, 250),
  task('ironwork-5', { kind: 'upgrade', upgrade: 'ironwork' }, 5, 50),
  task('ironwork-12', { kind: 'upgrade', upgrade: 'ironwork' }, 12, 250),
  // Skills: use each a few times.
  task('skill-flareRain', { kind: 'skill', skill: 'flareRain' }, 5, 40),
  task('skill-secondWind', { kind: 'skill', skill: 'secondWind' }, 4, 60),
  task('skill-stillfrost', { kind: 'skill', skill: 'stillfrost' }, 4, 80),
  task('skill-powderKeg', { kind: 'skill', skill: 'powderKeg' }, 4, 100),
  task('skill-emberWall', { kind: 'skill', skill: 'emberWall' }, 4, 120),
  task('skill-dawnbreak', { kind: 'skill', skill: 'dawnbreak' }, 3, 200),
  // Waves.
  task('wave-5', { kind: 'wave' }, 5, 60),
  task('wave-10', { kind: 'wave' }, 10, 200),
  task('wave-20', { kind: 'wave' }, 20, 600),
  task('wave-30', { kind: 'wave' }, 30, 1500),
];

/** Tasks of one kind about one subject (e.g. every Flame upgrade level) form a series, listed in rising order. */
export function taskSeries(task: TaskDef): string {
  const g = task.goal;
  switch (g.kind) {
    case 'kill': return `kill-${g.enemy}`;
    case 'hire': return `hire-${g.watchman}`;
    case 'rank': return `rank-${g.watchman}`;
    case 'upgrade': return `upgrade-${g.upgrade}`;
    case 'skill': return `skill-${g.skill}`;
    case 'wave': return 'wave';
  }
}

/** Look up a task by id. */
export function taskById(id: string): TaskDef | undefined {
  return TASKS.find((t) => t.id === id);
}
