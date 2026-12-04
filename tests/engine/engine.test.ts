import { describe, expect, it } from 'vitest';
import { applyCommand, createInitialState, enemyHpForWave, shotDamage, spawnInterval, step, towerMaxHp, upgradeCost, waveSize } from '@/game/engine';
import { nextRandom } from '@/game/engine/rng';
import { FIELD, TICK } from '@/data/balance';
import type { Enemy, GameState } from '@/types/game';

/** Run the engine for `seconds` of simulated time, collecting events. */
function run(state: GameState, seconds: number) {
  let s = state;
  const events: ReturnType<typeof step>['events'][number][] = [];
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    const r = step(s, TICK);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

const enemy = (id: number, x: number, y: number, hp = 10): Enemy => ({ id, kind: 'shambler', x, y, hp, maxHp: hp, attackCd: 0 });

describe('rng', () => {
  it('is deterministic and in [0,1)', () => {
    const a = nextRandom(123);
    const b = nextRandom(123);
    expect(a).toEqual(b);
    expect(a.value).toBeGreaterThanOrEqual(0);
    expect(a.value).toBeLessThan(1);
  });
});

describe('determinism', () => {
  it('same seed gives identical runs', () => {
    expect(run(createInitialState(7), 20).state).toEqual(run(createInitialState(7), 20).state);
  });
  it('different seeds differ', () => {
    expect(run(createInitialState(7), 5).state.enemies).not.toEqual(run(createInitialState(8), 5).state.enemies);
  });
  it('does not mutate the input state', () => {
    const s = createInitialState(1);
    const snapshot = JSON.stringify(s);
    step(s, TICK);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('combat', () => {
  it('shoots the nearest enemy to the tower', () => {
    const s: GameState = { ...createInitialState(1), toSpawn: 0, enemies: [enemy(10, 180, 100), enemy(11, 180, 400)], watchmen: [{ id: 1, kind: 'lamplighter', cooldown: 0 }] };
    const { events } = step(s, TICK);
    const hit = events.find((e) => e.type === 'enemyHit');
    expect(hit && hit.type === 'enemyHit' ? hit.enemyId : -1).toBe(11);
  });
  it('ignores enemies still above the screen', () => {
    const s: GameState = { ...createInitialState(1), toSpawn: 0, enemies: [enemy(10, 180, -10)], watchmen: [{ id: 1, kind: 'lamplighter', cooldown: 0 }] };
    expect(step(s, TICK).events.some((e) => e.type === 'enemyHit')).toBe(false);
  });
  it('kills award coins and a death event', () => {
    const s: GameState = { ...createInitialState(1), toSpawn: 0, enemies: [enemy(10, 180, 300, 1)], watchmen: [{ id: 1, kind: 'lamplighter', cooldown: 0 }] };
    const r = step(s, TICK);
    expect(r.events.some((e) => e.type === 'enemyDied')).toBe(true);
    expect(r.state.coins).toBeGreaterThan(s.coins);
    expect(r.state.kills).toBe(1);
  });
  it('enemies stop at the contact line and hurt the tower', () => {
    const s: GameState = { ...createInitialState(1), toSpawn: 0, watchmen: [], enemies: [enemy(10, 180, FIELD.contactY, 50)] };
    const r = step(s, TICK);
    expect(r.state.towerHp).toBeLessThan(s.towerHp);
    expect(r.events.some((e) => e.type === 'towerHit')).toBe(true);
  });
  it('flame upgrade raises damage', () => {
    const base = createInitialState(1).upgrades;
    expect(shotDamage('lamplighter', { ...base, flame: 4 })).toBeGreaterThan(shotDamage('lamplighter', base));
  });
});

describe('waves', () => {
  it('grow in size and toughness, and spawn faster up to a floor', () => {
    expect(waveSize(5)).toBeGreaterThan(waveSize(1));
    expect(enemyHpForWave('shambler', 5)).toBeGreaterThan(enemyHpForWave('shambler', 1));
    expect(spawnInterval(500)).toBeGreaterThan(0);
    expect(spawnInterval(5)).toBeLessThan(spawnInterval(1));
  });
  it('first kill lands within 5 seconds of starting', () => {
    const { events } = run(createInitialState(), 5);
    expect(events.some((e) => e.type === 'enemyDied')).toBe(true);
  });
  it('first upgrade is affordable within 20 seconds', () => {
    const { state } = run(createInitialState(), 20);
    expect(state.coins).toBeGreaterThanOrEqual(upgradeCost('flame', 0));
  });
  it('clears wave 1 and moves on to wave 2', () => {
    const { state, events } = run(createInitialState(), 40);
    expect(events.some((e) => e.type === 'waveCleared')).toBe(true);
    expect(state.wave).toBeGreaterThanOrEqual(2);
  });
  it('resets the wave gently when the tower falls', () => {
    const s: GameState = { ...createInitialState(1), coins: 33, towerHp: 1, watchmen: [], enemies: [enemy(10, 180, FIELD.contactY, 999)] };
    const r = step(s, TICK);
    expect(r.events.some((e) => e.type === 'towerFell')).toBe(true);
    expect(r.state.enemies).toHaveLength(0);
    expect(r.state.towerHp).toBe(towerMaxHp(s.upgrades));
    expect(r.state.coins).toBe(33);
    expect(r.state.wave).toBe(s.wave);
  });
});

describe('economy', () => {
  it('costs rise with level', () => {
    expect(upgradeCost('flame', 3)).toBeGreaterThan(upgradeCost('flame', 2));
  });
  it('buying spends coins and levels up', () => {
    const s = { ...createInitialState(1), coins: 100 };
    const r = applyCommand(s, { type: 'buyUpgrade', id: 'flame' });
    expect(r.state.upgrades.flame).toBe(1);
    expect(r.state.coins).toBe(100 - upgradeCost('flame', 0));
    expect(r.events[0]?.type).toBe('upgradeBought');
  });
  it('refuses when unaffordable', () => {
    const s = createInitialState(1);
    const r = applyCommand(s, { type: 'buyUpgrade', id: 'tempo' });
    expect(r.state).toBe(s);
  });
  it('ironwork raises max HP and heals by the gain', () => {
    const s = { ...createInitialState(1), coins: 100 };
    const r = applyCommand(s, { type: 'buyUpgrade', id: 'ironwork' });
    expect(towerMaxHp(r.state.upgrades)).toBeGreaterThan(towerMaxHp(s.upgrades));
    expect(r.state.towerHp).toBe(towerMaxHp(r.state.upgrades));
  });
});
