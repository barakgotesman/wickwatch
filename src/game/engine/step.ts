import { BOSS, ENEMIES, MOURNER } from '@/data/enemies';
import { FIELD, WAVES } from '@/data/balance';
import type { Enemy, EnemyKind, GameEvent, GameState } from '@/types/game';
import { fromDraft, rand, toDraft, type Draft } from './draft';
import { buildWave } from './waves';
import { restartWave, shieldFor } from './state';
import { enemyHpForWave, killCoins, spawnInterval, towerMaxHp, waveBonus } from './stats';
import { autoEquip, tickSkills } from './skills';
import { runWatchmen } from './watchmen';

/** Result of advancing the simulation. */
export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

type MutEnemy = Draft['enemies'][number];

/** Boss phase (1 summon, 2 charge, 3 darkness) from its HP, or 0 if there is no live boss. */
export function bossPhase(enemies: readonly Enemy[]): 0 | 1 | 2 | 3 {
  const boss = enemies.find((e) => ENEMIES[e.kind].boss && e.hp > 0);
  if (!boss) return 0;
  const f = boss.hp / boss.maxHp;
  return f <= BOSS.phase3At ? 3 : f <= BOSS.phase2At ? 2 : 1;
}

/** Create an enemy of `kind` at (x, y) with wave-scaled HP. */
function makeEnemy(d: Draft, kind: EnemyKind, x: number, y: number, hp?: number): MutEnemy {
  const maxHp = enemyHpForWave(kind, d.wave);
  const e: MutEnemy = {
    id: d.nextId++,
    kind,
    x,
    y,
    hp: hp ?? maxHp,
    maxHp,
    attackCd: 0,
    burnUntil: 0,
    burnDps: 0,
    stunUntil: 0,
    frozenUntil: 0,
    abilityCd: ENEMIES[kind].boss ? 3 : 0,
    chargeUntil: 0,
  };
  d.enemies.push(e);
  return e;
}

/** Start the current wave: fresh queue, shield, skill unlocks. */
function beginWave(d: Draft): void {
  const w = buildWave(d.wave, d.rng);
  d.queue = w.queue;
  d.rng = w.rng;
  d.spawnTimer = WAVES.firstSpawnDelay;
  d.phase = 'fighting';
  d.shield = shieldFor(d.watchmen);
  autoEquip(d);
  d.events.push({ type: 'waveStarted', wave: d.wave, boss: w.queue[0] === 'longNight' });
}

/** Spawn queued enemies whose timer has come up. */
function spawn(d: Draft, dt: number): void {
  if (d.phase !== 'fighting' || d.queue.length === 0) return;
  d.spawnTimer -= dt;
  while (d.spawnTimer <= 0 && d.queue.length > 0) {
    const kind = d.queue.shift() as EnemyKind;
    const def = ENEMIES[kind];
    const x = FIELD.spawnMarginX + rand(d) * (FIELD.width - FIELD.spawnMarginX * 2);
    const e = makeEnemy(d, kind, def.boss ? FIELD.towerX : x, def.boss ? -30 : FIELD.spawnY);
    d.events.push({ type: 'enemySpawned', enemyId: e.id, kind, x: e.x });
    d.spawnTimer += spawnInterval(d.wave) * def.spawnGap;
  }
}

/** Burning, ground zones and Mourner graves. */
function tickEffects(d: Draft, dt: number): void {
  for (const e of d.enemies) {
    if (d.time < e.burnUntil) e.hp -= e.burnDps * dt;
    if (ENEMIES[e.kind].flying) continue; // flyers ignore ground effects
    for (const z of d.zones) {
      if (e.x >= z.x && e.x <= z.x + z.w && e.y >= z.y && e.y <= z.y + z.h) e.hp -= z.dps * dt;
    }
  }
  d.zones = d.zones.filter((z) => z.until > d.time);

  const mourners = d.enemies.filter((e) => e.kind === 'mourner' && e.hp > 0);
  if (mourners.length === 0) {
    d.graves = [];
    return;
  }
  const channelling = mourners.some((m) => d.time >= m.stunUntil && d.time >= m.frozenUntil);
  for (let i = d.graves.length - 1; i >= 0; i--) {
    const g = d.graves[i];
    if (!g) continue;
    if (!channelling) {
      g.at += dt; // a stunned or frozen Mourner is interrupted: the rite stalls
    } else if (g.at <= d.time) {
      d.graves.splice(i, 1);
      const hp = Math.round(enemyHpForWave('shambler', d.wave) * MOURNER.hpFraction);
      const e = makeEnemy(d, 'shambler', g.x, g.y, hp);
      d.events.push({ type: 'enemyRevived', enemyId: e.id, x: e.x, y: e.y });
    }
  }
}

/** Movement, boss abilities and contact attacks. Returns total tower damage dealt. */
function moveEnemies(d: Draft, dt: number): number {
  let damage = 0;
  // Iterate over a snapshot: the boss can add summons mid-loop.
  for (const e of [...d.enemies]) {
    const def = ENEMIES[e.kind];
    if (d.time < e.frozenUntil || d.time < e.stunUntil) continue;

    let speed = def.speed;
    if (def.boss) {
      const phase = bossPhase([e]);
      e.abilityCd -= dt;
      if (phase === 1 && e.abilityCd <= 0) {
        for (let i = 0; i < BOSS.summonCount; i++) makeEnemy(d, 'shambler', e.x + (i === 0 ? -26 : 26), Math.max(0, e.y), undefined);
        e.abilityCd = BOSS.summonEvery;
      } else if (phase === 2 && e.abilityCd <= 0) {
        e.chargeUntil = d.time + BOSS.chargeSeconds;
        e.abilityCd = BOSS.chargeEvery;
      }
      if (d.time < e.chargeUntil) speed *= BOSS.chargeSpeedMul;
    }

    if (e.y < FIELD.contactY) {
      e.y = Math.min(FIELD.contactY, e.y + speed * dt);
      // Drift toward the tower so the crowd funnels in; flyers home in faster.
      const dx = FIELD.towerX - e.x;
      e.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * (def.flying ? 0.5 : 0.25) * dt);
    } else {
      e.attackCd -= dt;
      if (e.attackCd <= 0) {
        damage += def.contactDamage;
        e.attackCd += def.attackInterval;
      }
    }
  }
  return damage;
}

/** Remove the dead, pay coins, and mark graves near Mourners. */
function resolveDeaths(d: Draft): void {
  const alive: MutEnemy[] = [];
  const mourners = d.enemies.filter((e) => e.kind === 'mourner' && e.hp > 0);
  for (const e of d.enemies) {
    if (e.hp > 0) {
      alive.push(e);
      continue;
    }
    const reward = killCoins(e.kind, d.wave);
    d.coins += reward;
    d.kills += 1;
    d.killsByKind[e.kind] += 1;
    d.events.push({ type: 'enemyDied', enemyId: e.id, kind: e.kind, x: e.x, y: e.y, coins: reward });
    if (e.kind === 'shambler' && mourners.some((m) => (m.x - e.x) ** 2 + (m.y - e.y) ** 2 <= MOURNER.reviveRange ** 2)) {
      d.graves.push({ id: d.nextId++, x: e.x, y: e.y, at: d.time + MOURNER.reviveDelay });
    }
  }
  d.enemies = alive;
}

/**
 * Advance the simulation by `dt` seconds. Pure: same state + dt yields the same
 * result. Time is passed in, never read from a clock.
 */
export function step(prev: GameState, dt: number): StepResult {
  const d = toDraft(prev);
  d.time = prev.time + dt;
  const phaseBefore = bossPhase(prev.enemies);

  if (d.phase === 'resting') {
    d.restTimer -= dt;
    if (d.restTimer <= 0) {
      d.wave += 1;
      d.bestWave = Math.max(d.bestWave, d.wave);
      beginWave(d);
    }
  }

  spawn(d, dt);
  tickSkills(d, dt);
  tickEffects(d, dt);

  const towerDamage = moveEnemies(d, dt);
  if (towerDamage > 0) {
    const absorbed = Math.min(d.shield, towerDamage);
    d.shield -= absorbed;
    d.towerHp = Math.max(0, d.towerHp - (towerDamage - absorbed));
    d.events.push({ type: 'towerHit', damage: towerDamage });
  }

  runWatchmen(d, dt);
  resolveDeaths(d);

  const phaseAfter = bossPhase(d.enemies);
  if (phaseAfter !== 0 && phaseAfter !== phaseBefore && phaseAfter > 1) d.events.push({ type: 'bossPhase', phase: phaseAfter });

  const events = d.events;
  let state = fromDraft(d);

  // Tower falls: gentle reset of the current wave.
  if (state.towerHp <= 0) {
    events.push({ type: 'towerFell', wave: state.wave });
    return { state: restartWave(state), events };
  }

  // Wave cleared.
  if (state.phase === 'fighting' && state.queue.length === 0 && state.enemies.length === 0) {
    const bonus = waveBonus(state.wave);
    const max = towerMaxHp(state.upgrades);
    // Dawn mends the wick a little between waves, capped at max HP.
    state = { ...state, phase: 'resting', restTimer: WAVES.restSeconds, coins: state.coins + bonus, towerHp: Math.min(max, state.towerHp + max * 0.25), graves: [], bombs: [] };
    events.push({ type: 'waveCleared', wave: state.wave, bonus });
  }

  return { state, events };
}
