import { describe, expect, it } from 'vitest';
import { TASKS, taskById } from '@/data/tasks';
import { WATCHMAN_ORDER } from '@/data/watchmen';
import { applyCommand, taskComplete, taskProgress, visibleTasks } from '@/game/engine';
import { arena, enemy, run, watchman } from './helpers';

describe('tasks', () => {
  it('has unique ids and a task for each watchman and Hollow kind', () => {
    expect(new Set(TASKS.map((t) => t.id)).size).toBe(TASKS.length);
    for (const kind of WATCHMAN_ORDER) expect(TASKS.some((t) => t.goal.kind === 'rank' && t.goal.watchman === kind)).toBe(true);
    expect(TASKS.filter((t) => t.goal.kind === 'kill')).toHaveLength(7);
  });

  it('counts kills per Hollow kind and skill uses', () => {
    const killed = run(
      arena({ watchmen: [watchman('lamplighter')], enemies: [enemy(10, 180, 400, 1, 'skitter')], spawnTimer: 99 }),
      2,
    );
    expect(killed.state.killsByKind.skitter).toBe(1);
    const fired = applyCommand(killed.state, { type: 'useSkill', id: 'flareRain' });
    expect(fired.state.skillUses.flareRain).toBe(1);
  });

  it('tracks progress for ranks, hires and upgrades, clamped to the target', () => {
    const state = arena({ watchmen: [watchman('tinker', 3), watchman('bellringer', 1, 2)], upgrades: { flame: 50, tempo: 0, ironwork: 0 } });
    const t = (id: string) => taskById(id)!;
    expect(taskProgress(state, t('rank-tinker'))).toBe(3);
    expect(taskComplete(state, t('hire-bellringer'))).toBe(true);
    expect(taskProgress(state, t('flame-5'))).toBe(5);
  });

  it('pays the reward once, only when complete', () => {
    const base = arena({ coins: 0, bestWave: 5 });
    const early = applyCommand(arena({ coins: 0, bestWave: 4 }), { type: 'claimTask', id: 'wave-5' });
    expect(early.events).toHaveLength(0);
    const paid = applyCommand(base, { type: 'claimTask', id: 'wave-5' });
    expect(paid.state.coins).toBe(taskById('wave-5')!.reward);
    expect(paid.events[0]).toMatchObject({ type: 'taskClaimed', id: 'wave-5' });
    const again = applyCommand(paid.state, { type: 'claimTask', id: 'wave-5' });
    expect(again.state.coins).toBe(paid.state.coins);
    expect(applyCommand(base, { type: 'claimTask', id: 'nope' }).events).toHaveLength(0);
  });

  it('records the best wave as waves advance', () => {
    const resting = arena({ phase: 'resting', restTimer: 0.01, wave: 3, bestWave: 3 });
    expect(run(resting, 0.5).state.bestWave).toBe(4);
  });

  it('shows only the next task of each series and drops claimed ones', () => {
    const ids = (s: ReturnType<typeof arena>) => visibleTasks(s).map((t) => t.id);
    const fresh = arena();
    expect(ids(fresh)).toContain('flame-5');
    expect(ids(fresh)).not.toContain('flame-12');
    expect(ids(fresh).filter((id) => id.startsWith('wave-'))).toEqual(['wave-5']);
    const after = arena({ claimedTasks: ['flame-5', 'wave-5'] });
    expect(ids(after)).toContain('flame-12');
    expect(ids(after)).not.toContain('flame-5');
    expect(ids(after)).toContain('wave-10');
    expect(ids(after)).not.toContain('wave-20');
  });
});
