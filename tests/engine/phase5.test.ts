import { describe, expect, it } from 'vitest';
import { applyCommand, bossPhase, step } from '@/game/engine';
import { buildWave } from '@/game/engine/waves';
import { ENEMIES, MOURNER } from '@/data/enemies';
import { FIELD, TICK } from '@/data/balance';
import { SKILLS } from '@/data/skills';
import { SPECIAL, WATCHMEN } from '@/data/watchmen';
import { arena, enemy, run, watchman } from './helpers';

const hits = (events: ReturnType<typeof step>['events']) => events.filter((e) => e.type === 'enemyHit');

describe('waves and enemy mix', () => {
  it('only uses unlocked enemy kinds', () => {
    expect(new Set(buildWave(1, 1).queue)).toEqual(new Set(['shambler']));
    const late = new Set(buildWave(9, 1).queue);
    expect(late.has('longNight')).toBe(false);
    for (const k of late) expect(ENEMIES[k].unlockWave).toBeLessThanOrEqual(9);
  });
  it('skitters arrive in packs of four', () => {
    const q = buildWave(3, 2).queue;
    expect(q.filter((k) => k === 'skitter').length % (ENEMIES.skitter.pack + 1)).toBe(0);
  });
  it('every tenth wave is the boss alone', () => {
    expect(buildWave(10, 1).queue).toEqual(['longNight']);
    expect(buildWave(20, 1).queue).toEqual(['longNight']);
  });
  it('is deterministic for a seed', () => {
    expect(buildWave(8, 5)).toEqual(buildWave(8, 5));
  });
});

describe('watchmen', () => {
  it('Lamplighter ignites every 10th shot at 3 stars only', () => {
    const mk = (stars: number) => arena({ watchmen: [{ ...watchman('lamplighter', stars), shots: 9 }], enemies: [enemy(10, 180, 300, 999)] });
    expect(step(mk(3), TICK).state.enemies[0]?.burnUntil).toBeGreaterThan(0);
    expect(step(mk(2), TICK).state.enemies[0]?.burnUntil).toBe(0);
  });
  it('Bellringer pushes back and stuns at 3 stars', () => {
    const s = arena({ watchmen: [watchman('bellringer', 3)], enemies: [enemy(10, 180, 500, 999)] });
    const r = step(s, TICK);
    const e = r.state.enemies[0];
    expect(e?.y).toBeLessThan(500);
    expect(e?.stunUntil).toBeGreaterThan(r.state.time);
    expect(r.events.some((x) => x.type === 'shockwave')).toBe(true);
  });
  it('Bellringer does nothing with no one in range', () => {
    const s = arena({ watchmen: [watchman('bellringer')], enemies: [enemy(10, 180, 100, 999)] });
    expect(step(s, TICK).events).toHaveLength(0);
  });
  it('Moth Hunter targets the highest HP', () => {
    const s = arena({ watchmen: [watchman('mothHunter')], enemies: [enemy(10, 180, 450, 20), enemy(11, 100, 300, 90), enemy(12, 260, 400, 40)] });
    const h = hits(step(s, TICK).events)[0];
    expect(h && h.type === 'enemyHit' ? h.enemyId : 0).toBe(11);
  });
  it('Moth Hunter pierces up to two enemies behind at 3 stars', () => {
    // Points on the line from the Moth Hunter's muzzle (242, 542) through the target (230, 480).
    const behind = [enemy(11, 218, 418, 999), enemy(12, 206, 356, 999), enemy(13, 194, 294, 999)];
    const s = (stars: number) => arena({ watchmen: [watchman('mothHunter', stars)], enemies: [enemy(10, 230, 480, 2000), ...behind] });
    expect(hits(step(s(3), TICK).events)).toHaveLength(1 + SPECIAL.mothHunter.pierce);
    expect(hits(step(s(1), TICK).events)).toHaveLength(1);
  });
  it('Tinker splashes a cluster and leaves a puddle at 3 stars; flyers ignore the puddle', () => {
    const cluster = [enemy(10, 180, 300, 999), enemy(11, 190, 305, 999), enemy(12, 40, 120, 999)];
    const r = step(arena({ watchmen: [watchman('tinker', 3)], enemies: cluster }), TICK);
    expect(hits(r.events)).toHaveLength(2);
    expect(r.state.zones).toHaveLength(1);
    const flyer = { ...enemy(20, 180, 300, 100, 'gloamMoth') };
    const stood = arena({ zones: [{ id: 5, kind: 'puddle', x: 150, y: 280, w: 60, h: 40, dps: 50, until: 99 }], enemies: [flyer, enemy(21, 180, 300, 100)] });
    const after = step(stood, 0.5).state.enemies;
    expect(after.find((e) => e.id === 20)?.hp).toBe(100);
    expect(after.find((e) => e.id === 21)?.hp).toBeLessThan(100);
  });
  it('Chandler repairs the tower and shields at wave start (3 stars)', () => {
    const hurt = arena({ watchmen: [watchman('chandler')], towerHp: 50 });
    expect(step(hurt, TICK).state.towerHp).toBeGreaterThan(50);
    const resting = arena({ phase: 'resting', restTimer: 0.001, wave: 1, watchmen: [watchman('chandler', 3)] });
    expect(step(resting, TICK).state.shield).toBe(SPECIAL.chandler.shield);
  });
  it('shield absorbs contact damage before HP', () => {
    const s = arena({ shield: 30, enemies: [enemy(10, 180, FIELD.contactY, 999)] });
    const r = step(s, TICK);
    expect(r.state.shield).toBeLessThan(30);
    expect(r.state.towerHp).toBe(s.towerHp);
  });
});

describe('Hollow', () => {
  it('Snuffer slows watchman fire while near the tower', () => {
    const base = (extra: ReturnType<typeof enemy>[]) => arena({ watchmen: [{ ...watchman('lamplighter'), cooldown: 0 }], enemies: [enemy(10, 180, 100, 99999), ...extra] });
    const count = (s: ReturnType<typeof arena>) => hits(run(s, 6).events).length;
    expect(count(base([enemy(11, 180, 400, 99999, 'snuffer')]))).toBeLessThan(count(base([])));
  });
  it('Mourner revives a nearby fallen Shambler, unless stunned', () => {
    const mourner = enemy(30, 200, 200, 9999, 'mourner');
    const dead = enemy(31, 190, 210, 0);
    const s = arena({ enemies: [mourner, dead] });
    const first = step(s, TICK).state;
    expect(first.graves).toHaveLength(1);
    const risen = run(first, MOURNER.reviveDelay + 0.5);
    expect(risen.events.some((e) => e.type === 'enemyRevived')).toBe(true);

    const stunned = { ...first, enemies: first.enemies.map((e) => ({ ...e, stunUntil: 999 })) };
    expect(run(stunned, MOURNER.reviveDelay + 0.5).events.some((e) => e.type === 'enemyRevived')).toBe(false);
  });
  it('Mourner death cancels pending graves', () => {
    const s = arena({ graves: [{ id: 1, x: 10, y: 10, at: 99 }], enemies: [] });
    expect(step(s, TICK).state.graves).toHaveLength(0);
  });
  it('frozen enemies do not move', () => {
    const s = arena({ enemies: [{ ...enemy(10, 100, 100, 50), frozenUntil: 99 }] });
    expect(step(s, 1).state.enemies[0]?.y).toBe(100);
  });
});

describe('The Long Night', () => {
  const boss = (hpFrac: number) => ({ ...enemy(50, 180, 100, 1000, 'longNight'), hp: 1000 * hpFrac });
  it('reports phases by remaining HP', () => {
    expect(bossPhase([boss(1)])).toBe(1);
    expect(bossPhase([boss(0.5)])).toBe(2);
    expect(bossPhase([boss(0.2)])).toBe(3);
    expect(bossPhase([])).toBe(0);
  });
  it('summons Shamblers in phase 1', () => {
    const s = arena({ enemies: [{ ...boss(1), abilityCd: 0 }] });
    expect(step(s, TICK).state.enemies.filter((e) => e.kind === 'shambler').length).toBe(2);
  });
  it('charges in phase 2', () => {
    const s = arena({ enemies: [{ ...boss(0.5), abilityCd: 0 }] });
    const e = step(s, TICK).state.enemies[0];
    expect(e?.chargeUntil).toBeGreaterThan(0);
  });
  it('darkness in phase 3 halves-ish watchman fire', () => {
    const mk = (f: number) => arena({ watchmen: [watchman('lamplighter')], enemies: [enemy(60, 180, 200, 1e6), { ...boss(f), y: -50 }] });
    const n = (f: number) => hits(run(mk(f), 8).events).length;
    expect(n(0.2)).toBeLessThan(n(1));
  });
  it('announces a phase change', () => {
    const s = arena({ enemies: [{ ...boss(0.67), maxHp: 1000 }], watchmen: [watchman('lamplighter')] });
    const near = { ...s, enemies: [{ ...(s.enemies[0] as ReturnType<typeof enemy>), y: 300 }] };
    const r = run(near, 3);
    expect(r.events.some((e) => e.type === 'bossPhase')).toBe(true);
  });
});

describe('skills', () => {
  const ready = (over = {}) => arena({ wave: 6, equipped: ['flareRain', 'stillfrost', 'powderKeg'], ...over });
  it('cannot be used when locked, unequipped or on cooldown', () => {
    const early = arena({ wave: 1, equipped: ['flareRain', null, null] });
    expect(applyCommand(early, { type: 'useSkill', id: 'stillfrost' }).events).toHaveLength(0);
    const fired = applyCommand(early, { type: 'useSkill', id: 'flareRain' });
    expect(fired.state.skills.flareRain).toBe(SKILLS.flareRain.cooldown);
    expect(applyCommand(fired.state, { type: 'useSkill', id: 'flareRain' }).state).toBe(fired.state);
  });
  it('Flare Rain damages enemies on screen', () => {
    const r = applyCommand(ready({ enemies: [enemy(1, 100, 200, 100), enemy(2, 200, 250, 100)] }), { type: 'useSkill', id: 'flareRain' });
    expect(r.state.enemies.some((e) => e.hp < 100)).toBe(true);
  });
  it('Stillfrost freezes everyone', () => {
    const r = applyCommand(ready({ enemies: [enemy(1, 100, 200, 100)] }), { type: 'useSkill', id: 'stillfrost' });
    expect(r.state.enemies[0]?.frozenUntil).toBeGreaterThan(0);
  });
  it('Powder Keg explodes after a delay at the chosen spot', () => {
    const fired = applyCommand(ready({ enemies: [enemy(1, 120, 200, 500)] }), { type: 'useSkill', id: 'powderKeg', x: 120, y: 200 });
    expect(fired.state.bombs).toHaveLength(1);
    const after = run(fired.state, 2);
    expect(after.events.some((e) => e.type === 'bombExploded')).toBe(true);
    expect(after.state.enemies[0]?.hp).toBeLessThan(500);
  });
  it('Dawnbreak hits the boss four times as hard', () => {
    const s = arena({ wave: 10, equipped: ['dawnbreak', null, null], enemies: [enemy(1, 100, 200, 1000), enemy(2, 200, 200, 1000, 'longNight')] });
    const r = applyCommand(s, { type: 'useSkill', id: 'dawnbreak' }).state.enemies;
    expect(1000 - (r[1]?.hp ?? 0)).toBe(4 * (1000 - (r[0]?.hp ?? 0)));
  });
  it('Second Wind doubles fire rate for its duration', () => {
    const mk = (wind: boolean) => arena({ hasteUntil: wind ? 999 : 0, watchmen: [watchman('lamplighter')], enemies: [enemy(1, 180, 200, 1e7)] });
    expect(hits(run(mk(true), 6).events).length).toBeGreaterThan(hits(run(mk(false), 6).events).length * 1.7);
  });
  it('Ember Wall burns ground enemies crossing it, then expires', () => {
    const fired = applyCommand(ready({ wave: 6, equipped: ['emberWall', null, null], enemies: [enemy(1, 180, 300, 500)] }), { type: 'useSkill', id: 'emberWall', x: 180, y: 300 });
    expect(step(fired.state, 1).state.enemies[0]?.hp).toBeLessThan(500);
    expect(run(fired.state, 7).state.zones).toHaveLength(0);
  });
  it('new skills auto-equip at their unlock wave', () => {
    const s = arena({ phase: 'resting', restTimer: 0.001, wave: 1 });
    const r = step(s, TICK);
    expect(r.state.equipped).toContain('secondWind');
    expect(r.events.some((e) => e.type === 'skillUnlocked')).toBe(true);
  });
  it('equipSkill swaps slots and rejects locked skills', () => {
    const s = arena({ wave: 3, equipped: ['flareRain', 'secondWind', 'stillfrost'] });
    expect(applyCommand(s, { type: 'equipSkill', slot: 0, id: 'stillfrost' }).state.equipped).toEqual(['stillfrost', 'secondWind', 'flareRain']);
    expect(applyCommand(s, { type: 'equipSkill', slot: 0, id: 'dawnbreak' }).state).toBe(s);
  });
});

describe('hiring', () => {
  it('requires the unlock wave and enough coins, and only once', () => {
    const rich = arena({ coins: 9999, wave: 1, watchmen: [watchman('lamplighter')] });
    expect(applyCommand(rich, { type: 'hireWatchman', kind: 'bellringer' }).state).toBe(rich);
    const ok = applyCommand({ ...rich, wave: 2 }, { type: 'hireWatchman', kind: 'bellringer' });
    expect(ok.state.watchmen).toHaveLength(2);
    expect(ok.state.coins).toBe(9999 - WATCHMEN.bellringer.hireCost);
    expect(applyCommand(ok.state, { type: 'hireWatchman', kind: 'bellringer' }).state).toBe(ok.state);
    expect(applyCommand({ ...rich, wave: 2, coins: 1 }, { type: 'hireWatchman', kind: 'bellringer' }).state.watchmen).toHaveLength(1);
  });
  it('stars up to three and no further', () => {
    let s = arena({ coins: 99999, watchmen: [watchman('lamplighter')] });
    for (let i = 0; i < 4; i++) s = applyCommand(s, { type: 'starWatchman', kind: 'lamplighter' }).state;
    expect(s.watchmen[0]?.stars).toBe(3);
    expect(s.coins).toBe(99999 - WATCHMEN.lamplighter.starCosts[0] - WATCHMEN.lamplighter.starCosts[1]);
  });
});

describe('focus fire', () => {
  const targetOf = (state: ReturnType<typeof arena>) => {
    const h = hits(step(state, TICK).events)[0];
    return h && h.type === 'enemyHit' ? h.enemyId : 0;
  };
  it('a focused watchman shoots the chosen enemy instead of the nearest', () => {
    const base = arena({ watchmen: [watchman('lamplighter')], enemies: [enemy(10, 180, 500, 999), enemy(11, 100, 260, 999)] });
    expect(targetOf(base)).toBe(10);
    const focused = applyCommand(base, { type: 'focusWatchman', kind: 'lamplighter', enemyId: 11 }).state;
    expect(targetOf(focused)).toBe(11);
  });
  it('the Moth Hunter and Tinker obey it too', () => {
    const enemies = [enemy(10, 180, 450, 20), enemy(11, 100, 300, 90), enemy(12, 260, 400, 40)];
    for (const kind of ['mothHunter', 'tinker'] as const) {
      const base = arena({ watchmen: [watchman(kind)], enemies });
      const focused = applyCommand(base, { type: 'focusWatchman', kind, enemyId: 12 }).state;
      const ids = hits(step(focused, TICK).events).map((e) => (e.type === 'enemyHit' ? e.enemyId : 0));
      expect(ids).toContain(12);
    }
  });
  it('falls back to automatic targeting when the focus dies, and clears it', () => {
    const base = arena({ watchmen: [watchman('lamplighter')], enemies: [enemy(10, 180, 500, 999), enemy(11, 100, 260, 1)] });
    const focused = applyCommand(base, { type: 'focusWatchman', kind: 'lamplighter', enemyId: 11 }).state;
    const afterKill = step(focused, TICK).state; // the first shot kills the focus
    expect(afterKill.enemies.some((e) => e.id === 11)).toBe(false);
    const next = step({ ...afterKill, watchmen: afterKill.watchmen.map((w) => ({ ...w, cooldown: 0 })) }, TICK);
    expect(next.state.watchmen[0]?.focus).toBeUndefined();
    expect(hits(next.events)[0]).toMatchObject({ enemyId: 10 });
  });
  it('ignores a focus target that is out of range until it walks in, and rejects bad orders', () => {
    const far = enemy(11, 20, -300, 999);
    const base = arena({ watchmen: [watchman('lamplighter')], enemies: [enemy(10, 180, 500, 999), far] });
    const focused = applyCommand(base, { type: 'focusWatchman', kind: 'lamplighter', enemyId: 11 }).state;
    expect(targetOf(focused)).toBe(10);
    expect(applyCommand(base, { type: 'focusWatchman', kind: 'lamplighter', enemyId: 99 }).state).toBe(base); // unknown enemy
    expect(applyCommand(base, { type: 'focusWatchman', kind: 'bellringer', enemyId: 10 }).state).toBe(base); // area role
    const cleared = applyCommand(focused, { type: 'focusWatchman', kind: 'lamplighter', enemyId: null }).state;
    expect(cleared.watchmen[0]?.focus).toBeUndefined();
  });
});
