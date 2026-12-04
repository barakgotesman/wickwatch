import { ENEMIES } from '@/data/enemies';
import { FIELD, WAVES } from '@/data/balance';
import { WATCHMEN } from '@/data/watchmen';
import type { Enemy, GameEvent, GameState, Watchman } from '@/types/game';
import { nextRandom } from './rng';
import { restartWave } from './state';
import { enemyHpForWave, shotDamage, shotsPerSecond, spawnInterval, towerMaxHp, waveBonus, waveSize } from './stats';

/** Result of advancing the simulation. */
export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** Squared distance from the tower to an enemy; used for nearest-target selection. */
function towerDistSq(e: Enemy): number {
  const dx = e.x - FIELD.towerX;
  const dy = e.y - FIELD.towerY;
  return dx * dx + dy * dy;
}

/**
 * Advance the simulation by `dt` seconds. Pure: same state + dt yields the same
 * result. Time is passed in, never read from a clock.
 */
export function step(prev: GameState, dt: number): StepResult {
  const events: GameEvent[] = [];
  let rng = prev.rng;
  let nextId = prev.nextId;
  let phase = prev.phase;
  let wave = prev.wave;
  let toSpawn = prev.toSpawn;
  let spawnTimer = prev.spawnTimer;
  let restTimer = prev.restTimer;
  let coins = prev.coins;
  let towerHp = prev.towerHp;
  let kills = prev.kills;
  let enemies: Enemy[] = prev.enemies.map((e) => ({ ...e }));
  let watchmen: Watchman[] = prev.watchmen.map((w) => ({ ...w }));

  // --- Rest between waves ---------------------------------------------------
  if (phase === 'resting') {
    restTimer -= dt;
    if (restTimer <= 0) {
      phase = 'fighting';
      wave += 1;
      toSpawn = waveSize(wave);
      spawnTimer = WAVES.firstSpawnDelay;
      events.push({ type: 'waveStarted', wave });
    }
  }

  // --- Spawning -------------------------------------------------------------
  if (phase === 'fighting' && toSpawn > 0) {
    spawnTimer -= dt;
    while (spawnTimer <= 0 && toSpawn > 0) {
      const r = nextRandom(rng);
      rng = r.state;
      const x = FIELD.spawnMarginX + r.value * (FIELD.width - FIELD.spawnMarginX * 2);
      const hp = enemyHpForWave('shambler', wave);
      enemies.push({ id: nextId, kind: 'shambler', x, y: FIELD.spawnY, hp, maxHp: hp, attackCd: 0 });
      events.push({ type: 'enemySpawned', enemyId: nextId, x });
      nextId += 1;
      toSpawn -= 1;
      spawnTimer += spawnInterval(wave);
    }
  }

  // --- Enemy movement and contact attacks ------------------------------------
  let towerDamage = 0;
  enemies = enemies.map((e) => {
    const def = ENEMIES[e.kind];
    if (e.y < FIELD.contactY) {
      const y = Math.min(FIELD.contactY, e.y + def.speed * dt);
      // Drift toward the tower so the crowd funnels in.
      const dx = FIELD.towerX - e.x;
      const x = e.x + Math.sign(dx) * Math.min(Math.abs(dx), def.speed * 0.25 * dt);
      return { ...e, x, y };
    }
    let attackCd = e.attackCd - dt;
    if (attackCd <= 0) {
      towerDamage += def.contactDamage;
      attackCd += def.attackInterval;
    }
    return { ...e, attackCd };
  });
  if (towerDamage > 0) {
    towerHp = Math.max(0, towerHp - towerDamage);
    events.push({ type: 'towerHit', damage: towerDamage });
  }

  // --- Watchmen fire ----------------------------------------------------------
  watchmen = watchmen.map((w) => {
    const def = WATCHMEN[w.kind];
    let cooldown = w.cooldown - dt;
    while (cooldown <= 0) {
      const rangeSq = def.range * def.range;
      let target: Enemy | undefined;
      let best = Infinity;
      for (const e of enemies) {
        if (e.hp <= 0 || e.y < 0) continue;
        const d = towerDistSq(e);
        if (d <= rangeSq && d < best) {
          best = d;
          target = e;
        }
      }
      if (!target) {
        cooldown = 0; // idle: ready the moment something walks into range
        break;
      }
      const damage = shotDamage(w.kind, prev.upgrades);
      const t = target;
      enemies = enemies.map((e) => (e.id === t.id ? { ...e, hp: e.hp - damage } : e));
      events.push({ type: 'enemyHit', enemyId: t.id, x: t.x, y: t.y, damage, fromX: FIELD.towerX + def.slotX, fromY: FIELD.towerY - 36 });
      cooldown += 1 / shotsPerSecond(w.kind, prev.upgrades);
    }
    return { ...w, cooldown };
  });

  // --- Deaths -------------------------------------------------------------------
  const alive: Enemy[] = [];
  for (const e of enemies) {
    if (e.hp > 0) {
      alive.push(e);
    } else {
      const reward = ENEMIES[e.kind].coins;
      coins += reward;
      kills += 1;
      events.push({ type: 'enemyDied', enemyId: e.id, x: e.x, y: e.y, coins: reward });
    }
  }
  enemies = alive;

  let state: GameState = {
    ...prev,
    time: prev.time + dt,
    rng,
    nextId,
    phase,
    wave,
    toSpawn,
    spawnTimer,
    restTimer,
    coins,
    towerHp,
    kills,
    enemies,
    watchmen,
  };

  // --- Tower falls: gentle reset of the current wave ----------------------------
  if (state.towerHp <= 0) {
    events.push({ type: 'towerFell', wave: state.wave });
    return { state: restartWave(state), events };
  }

  // --- Wave cleared ---------------------------------------------------------------
  if (state.phase === 'fighting' && state.toSpawn === 0 && state.enemies.length === 0) {
    const bonus = waveBonus(state.wave);
    // Dawn mends the wick a little between waves, capped at max HP.
    const healed = Math.min(towerMaxHp(state.upgrades), state.towerHp + towerMaxHp(state.upgrades) * 0.25);
    state = { ...state, phase: 'resting', restTimer: WAVES.restSeconds, coins: state.coins + bonus, towerHp: healed };
    events.push({ type: 'waveCleared', wave: state.wave, bonus });
  }

  return { state, events };
}
