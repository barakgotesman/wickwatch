import { FIELD } from '@/data/balance';
import { BOSS, ENEMIES, SNUFFER } from '@/data/enemies';
import { SKILL_FX } from '@/data/skills';
import { MUZZLE_HEIGHT, SPECIAL, WATCHMEN } from '@/data/watchmen';
import { UPGRADES } from '@/data/upgrades';
import type { Enemy, WatchmanKind } from '@/types/game';
import { hit, ignite, targetable, towerDistSq, type Draft } from './draft';
import { shotDamage, towerMaxHp } from './stats';

type Mut = Draft['watchmen'][number];

/** Combined fire-rate multiplier from Tempo, Second Wind, Snuffers and the boss's darkness. */
export function rateMultiplier(d: Draft): number {
  let mul = 1 + UPGRADES.tempo.perLevel * d.upgrades.tempo;
  if (d.time < d.hasteUntil) mul *= SKILL_FX.secondWind.fireRateMul;
  const dimRangeSq = SNUFFER.range * SNUFFER.range;
  if (d.enemies.some((e) => e.kind === 'snuffer' && e.hp > 0 && towerDistSq(e.x, e.y) <= dimRangeSq)) mul *= SNUFFER.fireRateMul;
  const boss = d.enemies.find((e) => ENEMIES[e.kind].boss && e.hp > 0);
  if (boss && boss.hp / boss.maxHp <= BOSS.phase3At) mul *= BOSS.darknessFireRateMul;
  return mul;
}

/** Let every watchman act for `dt` seconds. */
export function runWatchmen(d: Draft, dt: number): void {
  const mul = rateMultiplier(d);
  for (const w of d.watchmen) {
    const interval = WATCHMEN[w.kind].interval / mul;
    w.cooldown -= dt;
    while (w.cooldown <= 0) {
      if (!act(d, w)) {
        w.cooldown = 0; // idle: ready the moment there is something to do
        break;
      }
      w.cooldown += interval;
    }
  }
}

/** Perform one action. Returns false when there was nothing to do. */
function act(d: Draft, w: Mut): boolean {
  switch (w.kind) {
    case 'lamplighter':
      return lamplighter(d, w);
    case 'bellringer':
      return bellringer(d, w);
    case 'mothHunter':
      return mothHunter(d, w);
    case 'tinker':
      return tinker(d, w);
    case 'chandler':
      return chandler(d);
  }
}

function muzzle(kind: WatchmanKind): { x: number; y: number } {
  const slot = WATCHMEN[kind].slot;
  return { x: FIELD.towerX + slot.x, y: FIELD.towerY + slot.y - MUZZLE_HEIGHT };
}

function inRange(d: Draft, kind: WatchmanKind): Draft['enemies'] {
  const rSq = WATCHMEN[kind].range ** 2;
  return d.enemies.filter((e) => targetable(e) && towerDistSq(e.x, e.y) <= rSq);
}

/**
 * The enemy the player told this watchman to focus, if it can be shot right now. A dead or gone
 * enemy clears the order; one that is merely out of range is kept but ignored until it walks in.
 */
function focused(d: Draft, w: Mut): Draft['enemies'][number] | undefined {
  if (w.focus === undefined) return undefined;
  const e = d.enemies.find((x) => x.id === w.focus);
  if (!e || e.hp <= 0) {
    delete w.focus;
    return undefined;
  }
  return inRange(d, w.kind).includes(e) ? e : undefined;
}

/** Steady fire at the nearest target; every 10th shot ignites at 3 stars. */
function lamplighter(d: Draft, w: Mut): boolean {
  let target = focused(d, w);
  let best = Infinity;
  for (const e of target ? [] : inRange(d, w.kind)) {
    const dist = towerDistSq(e.x, e.y);
    if (dist < best) {
      best = dist;
      target = e;
    }
  }
  if (!target) return false;
  const m = muzzle(w.kind);
  hit(d, target, shotDamage(w.kind, d.upgrades), m.x, m.y, w.kind);
  w.shots += 1;
  if (w.stars >= 3 && w.shots % SPECIAL.lamplighter.igniteEvery === 0) ignite(d, target, SPECIAL.lamplighter.burnSeconds, SPECIAL.lamplighter.burnDps);
  return true;
}

/** Slow shockwave: damages and pushes back everything near the tower; stuns at 3 stars. */
function bellringer(d: Draft, w: Mut): boolean {
  const r = SPECIAL.bellringer.radius;
  const near = d.enemies.filter((e) => e.hp > 0 && e.y >= 0 && towerDistSq(e.x, e.y) <= r * r);
  if (near.length === 0) return false;
  const m = muzzle(w.kind);
  d.events.push({ type: 'shockwave', x: FIELD.towerX, y: FIELD.towerY, radius: r });
  for (const e of near) {
    hit(d, e, shotDamage(w.kind, d.upgrades), m.x, m.y, w.kind);
    const resist = ENEMIES[e.kind].boss ? BOSS.pushResist : 1;
    e.y = Math.max(0, e.y - SPECIAL.bellringer.push * resist);
    if (w.stars >= 3) e.stunUntil = Math.max(e.stunUntil, d.time + SPECIAL.bellringer.stunSeconds);
  }
  return true;
}

/** Sniper: highest HP in range; pierces up to two enemies behind it at 3 stars. */
function mothHunter(d: Draft, w: Mut): boolean {
  let target = focused(d, w);
  if (!target) for (const e of inRange(d, w.kind)) if (!target || e.hp > target.hp) target = e;
  if (!target) return false;
  const m = muzzle(w.kind);
  const damage = shotDamage(w.kind, d.upgrades);
  hit(d, target, damage, m.x, m.y, w.kind);
  if (w.stars >= 3) {
    // Enemies further along the line from the muzzle through the target.
    const dx = target.x - m.x;
    const dy = target.y - m.y;
    const len = Math.hypot(dx, dy) || 1;
    const behind = d.enemies
      .filter((e) => e !== target && targetable(e))
      .map((e) => {
        const along = ((e.x - m.x) * dx + (e.y - m.y) * dy) / len;
        const across = Math.abs((e.x - m.x) * dy - (e.y - m.y) * dx) / len;
        return { e, along, across };
      })
      .filter((c) => c.along > len && c.across <= SPECIAL.mothHunter.lineWidth)
      .sort((a, b) => a.along - b.along)
      .slice(0, SPECIAL.mothHunter.pierce);
    for (const c of behind) hit(d, c.e, damage, m.x, m.y, w.kind);
  }
  return true;
}

/** Lobs an oil flask at the biggest cluster; leaves a puddle at 3 stars. */
function tinker(d: Draft, w: Mut): boolean {
  const pool = inRange(d, w.kind);
  if (pool.length === 0) return false;
  const splash = SPECIAL.tinker.splash;
  // A focused target is final; otherwise aim at the biggest cluster.
  let target: Enemy | undefined = focused(d, w);
  if (!target) {
    let bestCount = -1;
    for (const e of pool) {
      const count = pool.filter((o) => (o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= splash * splash).length;
      if (count > bestCount) {
        bestCount = count;
        target = e;
      }
    }
  }
  if (!target) return false;
  const m = muzzle(w.kind);
  const damage = shotDamage(w.kind, d.upgrades);
  for (const e of pool) {
    if ((e.x - target.x) ** 2 + (e.y - target.y) ** 2 <= splash * splash) hit(d, e, damage, m.x, m.y, w.kind);
  }
  if (w.stars >= 3 && !ENEMIES[target.kind].flying) {
    const size = SPECIAL.tinker.puddleSize;
    d.zones.push({ id: d.nextId++, kind: 'puddle', x: target.x - size / 2, y: target.y - size / 4, w: size, h: size / 2, dps: SPECIAL.tinker.puddleDps, until: d.time + SPECIAL.tinker.puddleSeconds });
  }
  return true;
}

/** Repairs the tower; at 3 stars the wave-start shield is granted in the wave logic. */
function chandler(d: Draft): boolean {
  const max = towerMaxHp(d.upgrades);
  if (d.towerHp >= max) return false;
  const amount = Math.min(SPECIAL.chandler.heal, max - d.towerHp);
  d.towerHp += amount;
  d.events.push({ type: 'towerHealed', amount });
  return true;
}
