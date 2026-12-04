import { FIELD } from '@/data/balance';
import { ENEMIES } from '@/data/enemies';
import { SKILLS, SKILL_FX, SKILL_ORDER, SKILL_SLOTS } from '@/data/skills';
import type { SkillId } from '@/types/game';
import { hit, rand, targetable, type Draft } from './draft';

/** Whether the skill is unlocked at this wave. */
export function isUnlocked(id: SkillId, wave: number): boolean {
  return wave >= SKILLS[id].unlockWave;
}

/** Put newly unlocked skills into empty slots (so the player always has something to press). */
export function autoEquip(d: Draft): void {
  for (const id of SKILL_ORDER) {
    if (!isUnlocked(id, d.wave) || d.equipped.includes(id)) continue;
    const slot = d.equipped.indexOf(null);
    if (slot === -1 || slot >= SKILL_SLOTS) continue;
    d.equipped[slot] = id;
    if (SKILLS[id].unlockWave === d.wave) d.events.push({ type: 'skillUnlocked', id });
  }
}

/** Tick skill cooldowns and pending effects (bombs, zones, graves expire elsewhere). */
export function tickSkills(d: Draft, dt: number): void {
  for (const id of SKILL_ORDER) d.skills[id] = Math.max(0, d.skills[id] - dt);
  const fx = SKILL_FX.powderKeg;
  for (let i = d.bombs.length - 1; i >= 0; i--) {
    const b = d.bombs[i];
    if (!b || b.at > d.time) continue;
    d.bombs.splice(i, 1);
    d.events.push({ type: 'bombExploded', x: b.x, y: b.y, radius: fx.radius });
    for (const e of d.enemies) {
      if (e.hp > 0 && (e.x - b.x) ** 2 + (e.y - b.y) ** 2 <= fx.radius ** 2) hit(d, e, fx.damage, b.x, b.y - 30);
    }
  }
}

/** Densest cluster of ground enemies: the default spot for targeted skills. */
function bestSpot(d: Draft): { x: number; y: number } {
  const pool = d.enemies.filter(targetable);
  let best: { x: number; y: number } = { x: FIELD.towerX, y: 330 };
  let bestCount = 0;
  for (const e of pool) {
    const count = pool.filter((o) => (o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= 80 * 80).length;
    if (count > bestCount) {
      bestCount = count;
      best = { x: e.x, y: e.y };
    }
  }
  return best;
}

/** Trigger a skill if it is unlocked, equipped and off cooldown. Returns whether it fired. */
export function triggerSkill(d: Draft, id: SkillId, x?: number, y?: number): boolean {
  if (!isUnlocked(id, d.wave) || !d.equipped.includes(id) || d.skills[id] > 0) return false;
  const def = SKILLS[id];
  const spot = x !== undefined && y !== undefined ? { x: clamp(x, 0, FIELD.width), y: clamp(y, 0, FIELD.towerY - 20) } : bestSpot(d);
  d.skills[id] = def.cooldown;
  d.skillUses[id] += 1;
  d.events.push({ type: 'skillUsed', id, x: spot.x, y: spot.y });
  switch (id) {
    case 'flareRain': {
      const pool = d.enemies.filter(targetable);
      for (let i = 0; i < SKILL_FX.flareRain.flares && pool.length > 0; i++) {
        const e = pool[Math.floor(rand(d) * pool.length)];
        if (e) hit(d, e, SKILL_FX.flareRain.damage, e.x, -10);
      }
      break;
    }
    case 'stillfrost':
      for (const e of d.enemies) e.frozenUntil = Math.max(e.frozenUntil, d.time + SKILL_FX.stillfrost.seconds);
      break;
    case 'powderKeg':
      d.bombs.push({ id: d.nextId++, x: spot.x, y: spot.y, at: d.time + SKILL_FX.powderKeg.delay });
      break;
    case 'dawnbreak':
      for (const e of d.enemies) {
        if (e.hp <= 0) continue;
        hit(d, e, SKILL_FX.dawnbreak.damage * (ENEMIES[e.kind].boss ? SKILL_FX.dawnbreak.bossMultiplier : 1), FIELD.towerX, FIELD.towerY - 80);
      }
      break;
    case 'secondWind':
      d.hasteUntil = d.time + SKILL_FX.secondWind.seconds;
      break;
    case 'emberWall': {
      const f = SKILL_FX.emberWall;
      d.zones.push({ id: d.nextId++, kind: 'wall', x: spot.x - f.width / 2, y: spot.y - f.height / 2, w: f.width, h: f.height, dps: f.dps, until: d.time + f.seconds });
      break;
    }
  }
  return true;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
