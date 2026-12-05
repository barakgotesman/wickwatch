import Phaser from 'phaser';
import { ENEMIES } from '@/data/enemies';
import { FIELD } from '@/data/balance';
import { SKILL_FX } from '@/data/skills';
import { FOCUSABLE, WATCHMEN } from '@/data/watchmen';
import { bossPhase } from '@/game/engine';
import { towerMaxHp } from '@/game/engine/stats';
import type { GameSession } from '@/game/session/session';
import type { Enemy, EnemyKind, GameEvent, GameState, WatchmanKind } from '@/types/game';
import { drawEnemyFrame, drawScenery, drawUpgradeArt, ENEMY_FRAMES } from './art';
import { ARMOR_TIERS, drawArmor, drawWatchmanBody, drawWeaponArm, UNIT_H, UNIT_K, UNIT_W, WEAPON_H, WEAPON_W } from './watchmenArt';
import { WatchmanRig } from './watchmanRig';
import { AudioDirector, preloadAudio } from '@/services/audio';
import { ROLE_TINT, UpgradeVisuals } from './upgradeVisuals';

/** Scene key. */
export const BATTLE_SCENE_KEY = 'battle';

/** Where coins fly to: roughly under the HUD coin counter. */
const COIN_TARGET = { x: 52, y: 22 } as const;
const AMBIENT_DAY = 0xa59cd8;
const AMBIENT_DARK = 0x4a4478;
const LANTERN = { x: FIELD.towerX, y: FIELD.towerY - 72, radius: 520, darkRadius: 300 } as const;

/**
 * Emit-anywhere-in-a-rectangle zone built from Phaser's own Rectangle. The cast
 * works around a mismatch between Phaser's typings for Rectangle and RandomZone.
 */
function rectZone(w: number, h: number): Phaser.GameObjects.Particles.Zones.RandomZone {
  return new Phaser.GameObjects.Particles.Zones.RandomZone(new Phaser.Geom.Rectangle(0, 0, w, h) as unknown as Phaser.Types.GameObjects.Particles.RandomZoneSource);
}

/**
 * Phaser scene for the battlefield. It only draws: it reads state from the session,
 * turns engine events into effects, and never decides outcomes. Effects lean on
 * Phaser's own systems: Lights for the lantern, ParticleEmitters for sparks and
 * embers, Groups for pooling, Tweens for motion and camera Filters for the mood.
 */
export class BattleScene extends Phaser.Scene {
  private readonly session: GameSession;
  private enemyGroup!: Phaser.GameObjects.Group;
  private beamGroup!: Phaser.GameObjects.Group;
  private readonly sprites = new Map<number, Phaser.GameObjects.Sprite>();
  private readonly rigs = new Map<number, WatchmanRig>();
  private readonly rigByKind = new Map<WatchmanKind, WatchmanRig>();
  /** Soldier the player has tapped and is about to give a target to (UI state only, not game state). */
  private selected: WatchmanKind | null = null;
  private selectFx: Phaser.GameObjects.GameObject[] = [];
  /** One crosshair per watchman that has a focus order, following its enemy. */
  private readonly reticles = new Map<number, Phaser.GameObjects.Image>();
  private lastLob = 0;
  private readonly hpBars = new Map<number, Phaser.GameObjects.Rectangle>();
  private readonly barPool: Phaser.GameObjects.Rectangle[] = [];
  private readonly flashUntil = new Map<number, number>();
  private readonly watchmanSprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly zoneFx = new Map<number, { rect: Phaser.GameObjects.Rectangle; fire: Phaser.GameObjects.Particles.ParticleEmitter }>();
  private readonly bombFx = new Map<number, Phaser.GameObjects.Arc>();
  private readonly graveFx = new Map<number, Phaser.GameObjects.Ellipse>();
  private readonly floatPool: Phaser.GameObjects.Text[] = [];
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private coins!: Phaser.GameObjects.Particles.ParticleEmitter;
  private heal!: Phaser.GameObjects.Particles.ParticleEmitter;
  private lantern!: Phaser.GameObjects.Light;
  private visuals!: UpgradeVisuals;
  private mist!: Phaser.GameObjects.TileSprite;
  private shield!: Phaser.GameObjects.Arc;
  private hurt!: Phaser.GameObjects.Rectangle;
  private frost!: Phaser.GameObjects.Rectangle;
  private vignette?: Phaser.Filters.Vignette;
  private darkness = 0;
  private unsubscribe?: () => void;
  private audio?: AudioDirector;
  private reducedMotion = false;

  constructor(session: GameSession) {
    super({ key: BATTLE_SCENE_KEY });
    this.session = session;
  }

  /** Queue the generated sound effects and music loops. */
  preload(): void {
    preloadAudio(this.load);
  }

  /** Build textures, lighting, particles, scenery and subscribe to engine events. */
  create(): void {
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The canvas may be drawn at 2x for sharpness; zoom so the logical 360x640 field still fills it.
    this.cameras.main.setZoom(this.scale.width / FIELD.width).centerOn(FIELD.width / 2, FIELD.height / 2);
    this.makeTextures();
    this.lights.enable().setAmbientColor(AMBIENT_DAY);
    this.buildScenery();
    this.buildEmitters();
    this.registry.set('reducedMotion', this.reducedMotion);
    this.visuals = new UpgradeVisuals(this);

    this.enemyGroup = this.add.group({ classType: Phaser.GameObjects.Sprite, maxSize: 160 });
    this.beamGroup = this.add.group({ classType: Phaser.GameObjects.Image, maxSize: 24 });

    this.hurt = this.add.rectangle(FIELD.width / 2, FIELD.height / 2, FIELD.width, FIELD.height, 0xff2a2a, 0).setDepth(50);
    this.frost = this.add.rectangle(FIELD.width / 2, FIELD.height / 2, FIELD.width, FIELD.height, 0x8fd0ff, 0).setDepth(41);
    this.shield = this.add.circle(FIELD.towerX, FIELD.towerY - 40, 62).setStrokeStyle(2, 0x8fd0ff, 0.7).setVisible(false).setDepth(9);
    this.tweens.add({ targets: this.shield, scale: { from: 0.97, to: 1.03 }, duration: 700, yoyo: true, repeat: -1 });

    // Mood: a vignette closes in during the boss's darkness phase.
    this.vignette = this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.95, 0.35);

    // Tap a watchman, then tap an enemy to make them shoot it; the order itself is an engine command.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onTap, this);
    this.audio = new AudioDirector(this.sound);
    this.unsubscribe = this.session.subscribeEvents((e) => {
      this.audio?.handle(e);
      this.onEvent(e);
    });
    // Unsubscribe when the scene is torn down so StrictMode remounts do not leak listeners.
    const teardown = (): void => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onTap, this);
      this.unsubscribe?.();
      this.audio?.destroy();
      this.audio = undefined;
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, teardown);
    this.events.once(Phaser.Scenes.Events.DESTROY, teardown);
  }

  /** Per-frame: run the simulation, then sync sprites and effects to it. */
  update(_time: number, delta: number): void {
    this.session.advance(delta);
    const state = this.session.getState();
    const now = this.time.now;

    const seen = new Set<number>();
    for (const e of state.enemies) {
      seen.add(e.id);
      this.syncEnemy(e, state, now);
    }
    for (const [id, sprite] of this.sprites) if (!seen.has(id)) this.recycleEnemy(id, sprite);

    this.syncWatchmen(state);
    this.aimWatchmen(state, now, delta);
    this.syncReticles(state);
    this.visuals.update(state, this.watchmanSprites);
    this.syncZones(state, now);
    this.syncBombsAndGraves(state);
    this.syncMood(state);
    this.mist.tilePositionX += delta * 0.006;
  }

  // ----------------------------------------------------------------- set-up
  /** Bake every texture once from the code-drawn art. */
  private makeTextures(): void {
    const g = this.add.graphics();
    const bake = (key: string, w: number, h: number, draw: () => void) => {
      g.clear();
      draw();
      g.generateTexture(key, w, h);
    };
    for (const kind of Object.keys(ENEMIES) as EnemyKind[]) {
      const size = ENEMIES[kind].radius * 2 + 28;
      for (let f = 0; f < ENEMY_FRAMES; f++) bake(`enemy-${kind}-${f}`, size, size, () => drawEnemyFrame(g, kind, f, size / 2));
      // Walk cycle from the baked frames, played through Phaser's animation manager.
      this.anims.create({
        key: `walk-${kind}`,
        frames: Array.from({ length: ENEMY_FRAMES }, (_, f) => ({ key: `enemy-${kind}-${f}` })),
        frameRate: { shambler: 6, skitter: 15, bulwark: 4, gloamMoth: 12, snuffer: 5, mourner: 5, longNight: 4 }[kind],
        repeat: -1,
      });
    }
    for (const kind of Object.keys(WATCHMEN) as WatchmanKind[]) {
      bake(`watchman-${kind}`, UNIT_W * UNIT_K, UNIT_H * UNIT_K, () => drawWatchmanBody(g, kind));
      bake(`weapon-${kind}`, WEAPON_W * UNIT_K, WEAPON_H * UNIT_K, () => drawWeaponArm(g, kind));
    }
    for (let tier = 1; tier <= ARMOR_TIERS; tier++) bake(`armor-${tier}`, UNIT_W * UNIT_K, UNIT_H * UNIT_K, () => drawArmor(g, tier));
    bake('reticle', 36, 36, () => {
      g.lineStyle(2.4, 0xffffff, 1);
      g.strokeCircle(18, 18, 11);
      for (const [x0, y0, x1, y1] of [[18, 1, 18, 8], [18, 28, 18, 35], [1, 18, 8, 18], [28, 18, 35, 18]] as const) g.lineBetween(x0, y0, x1, y1);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(18, 18, 1.6);
    });
    bake('spark', 8, 8, () => {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(4, 4, 3.5);
    });
    bake('coin', 10, 10, () => {
      g.fillStyle(0xf4c04a, 1);
      g.fillCircle(5, 5, 4.5);
      g.fillStyle(0xfff2b0, 1);
      g.fillCircle(4, 4, 1.8);
    });
    bake('beam', 4, 4, () => {
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 4, 4);
    });
    bake('mist', 256, 128, () => {
      for (let i = 0; i < 26; i++) {
        g.fillStyle(0xb9b4e0, 0.035);
        g.fillEllipse((i * 97) % 256, 20 + ((i * 53) % 90), 90 + ((i * 31) % 70), 30 + ((i * 17) % 24));
      }
    });
    g.destroy();
    drawScenery(this);
    drawUpgradeArt(this);
  }

  /** Sky, moon, skyline and tower as lit images, plus the lantern Light and drifting mist. */
  private buildScenery(): void {
    this.add.image(FIELD.width / 2, FIELD.height / 2, 'sky').setDepth(0);
    const stars = this.add.image(FIELD.width / 2, FIELD.height / 2, 'stars').setDepth(0.1);
    this.tweens.add({ targets: stars, alpha: { from: 0.55, to: 1 }, duration: 2400, yoyo: true, repeat: -1, ease: 'sine.inout' });
    this.add.image(300, 90, 'moon').setDepth(0.2).setBlendMode(Phaser.BlendModes.ADD);

    const far = this.add.image(FIELD.width / 2, FIELD.height / 2, 'skylineFar').setDepth(0.5).setLighting(true);
    const near = this.add.image(FIELD.width / 2, FIELD.height / 2, 'skylineNear').setDepth(0.6).setLighting(true);
    // Gentle parallax sway so the city feels like it has depth.
    if (!this.reducedMotion) {
      this.tweens.add({ targets: far, x: FIELD.width / 2 + 5, duration: 9000, yoyo: true, repeat: -1, ease: 'sine.inout' });
      this.tweens.add({ targets: near, x: FIELD.width / 2 - 8, duration: 7000, yoyo: true, repeat: -1, ease: 'sine.inout' });
    }
    this.add.image(FIELD.width / 2, FIELD.height / 2, 'groundTower').setDepth(1).setLighting(true);

    this.mist = this.add.tileSprite(FIELD.width / 2, 440, FIELD.width, 128, 'mist').setDepth(2).setAlpha(0.7);

    this.lantern = this.lights.addLight(LANTERN.x, LANTERN.y, LANTERN.radius, 0xffb347, 1.25);
    this.tweens.add({ targets: this.lantern, intensity: { from: 1.05, to: 1.45 }, duration: 650, yoyo: true, repeat: -1, ease: 'sine.inout' });
    this.add.image(LANTERN.x, LANTERN.y - 2, 'lanternGlow').setDepth(8).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
  }

  /** Persistent particle emitters; effects call `explode` on them. */
  private buildEmitters(): void {
    // Ambient embers drift up from the ground for the whole run.
    this.add.particles(0, FIELD.height, 'spark', {
      emitZone: rectZone(FIELD.width, 10),
      lifespan: 6000,
      speedY: { min: -26, max: -8 },
      speedX: { min: -8, max: 14 },
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.8, end: 0 },
      color: [0xffd27a, 0xff8a3d],
      frequency: 260,
      blendMode: 'ADD',
    }).setDepth(7);
    this.sparks = this.add.particles(0, 0, 'spark', {
      lifespan: { min: 200, max: 450 },
      speed: { min: 40, max: 160 },
      scale: { start: 0.8, end: 0 },
      alpha: { start: 1, end: 0 },
      color: [0xffffff, 0xffd27a, 0xff8a3d],
      gravityY: 120,
      blendMode: 'ADD',
      emitting: false,
    }).setDepth(20);
    this.heal = this.add.particles(0, 0, 'spark', {
      lifespan: 700,
      moveToX: FIELD.towerX,
      moveToY: FIELD.towerY - 70,
      scale: { start: 0.9, end: 0.3 },
      alpha: { start: 1, end: 0 },
      tint: 0x8ff0a4,
      blendMode: 'ADD',
      emitting: false,
    }).setDepth(20);
    this.coins = this.add.particles(0, 0, 'coin', {
      lifespan: 750,
      moveToX: COIN_TARGET.x,
      moveToY: COIN_TARGET.y,
      scale: { start: 1, end: 0.6 },
      alpha: { start: 1, end: 0.4 },
      emitting: false,
    }).setDepth(30);
  }

  // ------------------------------------------------------------ enemy sprites
  /** Create or move the sprite (and tiny HP bar) for one enemy. */
  private syncEnemy(e: Enemy, state: GameState, now: number): void {
    const def = ENEMIES[e.kind];
    let sprite = this.sprites.get(e.id);
    if (!sprite) {
      sprite = (this.enemyGroup.get(e.x, e.y, `enemy-${e.kind}-0`) as Phaser.GameObjects.Sprite | null) ?? undefined;
      if (!sprite) return; // pool exhausted: skip drawing rather than grow without bound
      sprite.setTexture(`enemy-${e.kind}-0`).setLighting(true).setActive(true).setVisible(true).setScale(def.boss ? 1.15 : 1).setAngle(0).setAlpha(0);
      sprite.play({ key: `walk-${e.kind}`, startFrame: e.id % ENEMY_FRAMES });
      this.sprites.set(e.id, sprite);
      this.tweens.add({ targets: sprite, alpha: 1, duration: 180 }); // fade in rather than pop
    }
    // Frozen or stunned enemies freeze mid-stride.
    const halted = state.time < e.frozenUntil || state.time < e.stunUntil;
    if (halted && !sprite.anims.isPaused) sprite.anims.pause();
    else if (!halted && sprite.anims.isPaused) sprite.anims.resume();
    const hover = def.flying ? Math.sin(now / 200 + e.id) * 5 - 6 : 0;
    sprite.setPosition(e.x, e.y + hover).setDepth(5 + e.y / 1000);

    // Hit flash fills the sprite white; ice and stun tint it.
    if ((this.flashUntil.get(e.id) ?? 0) > now) sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (state.time < e.frozenUntil) sprite.setTint(0x8fd0ff).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (state.time < e.stunUntil) sprite.setTint(0xffe27a).setTintMode(Phaser.TintModes.MULTIPLY);
    else if (state.time < e.burnUntil) sprite.setTint(0xff9a5c).setTintMode(Phaser.TintModes.MULTIPLY);
    else sprite.clearTint();

    let bar = this.hpBars.get(e.id);
    if (!bar) {
      bar = this.barPool.pop() ?? this.add.rectangle(0, 0, 24, 3, 0xe8553b).setOrigin(0, 0.5).setDepth(6);
      bar.setVisible(true).setFillStyle(def.boss ? 0xb04bd8 : 0xe8553b);
      this.hpBars.set(e.id, bar);
    }
    const ratio = Math.max(0, e.hp / e.maxHp);
    bar.setVisible(ratio < 1 || def.boss).setPosition(e.x - def.radius, e.y - def.radius - 10).setSize(def.radius * 2 * ratio, def.boss ? 5 : 3);
  }

  /** Return an enemy sprite and its bar to their pools. */
  private recycleEnemy(id: number, sprite: Phaser.GameObjects.Sprite): void {
    sprite.stop();
    sprite.clearTint().setScale(1).setAngle(0).setAlpha(1);
    this.enemyGroup.killAndHide(sprite);
    this.sprites.delete(id);
    this.flashUntil.delete(id);
    const bar = this.hpBars.get(id);
    if (bar) {
      bar.setVisible(false);
      this.barPool.push(bar);
      this.hpBars.delete(id);
    }
  }

  /** A tap on the field: pick a soldier, or (with one picked) pick the enemy they should shoot. */
  private onTap(pointer: Phaser.Input.Pointer): void {
    const x = pointer.worldX;
    const y = pointer.worldY;
    for (const rig of this.rigs.values()) {
      if (!Phaser.Geom.Rectangle.Inflate(rig.body.getBounds(), 14, 8).contains(x, y)) continue;
      this.tapSoldier(rig);
      return;
    }
    if (!this.selected) return;
    const state = this.session.getState();
    let best: Enemy | undefined;
    let bestD = Infinity;
    for (const e of state.enemies) {
      if (e.hp <= 0 || e.y < 0) continue;
      const reach = ENEMIES[e.kind].radius + 18; // fingers are fat: a generous hit area
      const d = Math.hypot(e.x - x, e.y - 10 - y);
      if (d <= reach && d < bestD) {
        best = e;
        bestD = d;
      }
    }
    if (best) {
      this.session.dispatch({ type: 'focusWatchman', kind: this.selected, enemyId: best.id });
      this.ring(best.x, best.y, 30, ROLE_TINT[this.selected]);
    }
    this.select(null);
  }

  /** Tap on a soldier: pick them, or drop the pick; tapping a picked soldier who has an order cancels it. */
  private tapSoldier(rig: WatchmanRig): void {
    if (!FOCUSABLE.includes(rig.kind)) {
      this.tweens.add({ targets: rig.body, y: rig.body.y - 5, duration: 90, yoyo: true }); // area roles take no orders
      return;
    }
    if (this.selected === rig.kind) {
      const hasOrder = this.session.getState().watchmen.some((w) => w.id === rig.id && w.focus !== undefined);
      if (hasOrder) this.session.dispatch({ type: 'focusWatchman', kind: rig.kind, enemyId: null });
      this.select(null);
      return;
    }
    this.select(rig.kind);
  }

  /** Show which soldier is waiting for a target: a pulsing ring at their feet and a bobbing crosshair above. */
  private select(kind: WatchmanKind | null): void {
    this.selected = kind;
    for (const o of this.selectFx) o.destroy();
    this.selectFx = [];
    const rig = kind ? this.rigByKind.get(kind) : undefined;
    if (!rig || !kind) return;
    const tint = ROLE_TINT[kind];
    const ring = this.add.ellipse(rig.body.x, rig.body.y - 1, 46, 13, tint, 0.18).setStrokeStyle(2, tint, 0.95).setDepth(3.95);
    this.tweens.add({ targets: ring, scaleX: { from: 0.92, to: 1.12 }, alpha: { from: 0.7, to: 1 }, duration: 480, yoyo: true, repeat: -1, ease: 'sine.inout' });
    const mark = this.add.image(rig.body.x, rig.body.y - rig.body.displayHeight - 12, 'reticle').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(20).setScale(0.7);
    this.tweens.add({ targets: mark, y: mark.y - 5, angle: 90, duration: 700, yoyo: true, repeat: -1, ease: 'sine.inout' });
    this.selectFx = [ring, mark];
  }

  /** Keep a crosshair on every enemy a watchman has been ordered to shoot. */
  private syncReticles(state: GameState): void {
    const live = new Set<number>();
    for (const w of state.watchmen) {
      const sprite = w.focus === undefined ? undefined : this.sprites.get(w.focus);
      if (!sprite) continue;
      live.add(w.id);
      let mark = this.reticles.get(w.id);
      if (!mark) {
        mark = this.add.image(sprite.x, sprite.y, 'reticle').setTint(ROLE_TINT[w.kind]).setBlendMode(Phaser.BlendModes.ADD).setDepth(19);
        this.tweens.add({ targets: mark, angle: 360, duration: 2400, repeat: -1 });
        this.reticles.set(w.id, mark);
      }
      const enemy = state.enemies.find((e) => e.id === w.focus);
      mark.setPosition(sprite.x, sprite.y - 6).setScale(((enemy ? ENEMIES[enemy.kind].radius : 14) + 10) / 14);
    }
    for (const [id, mark] of this.reticles) {
      if (live.has(id)) continue;
      mark.destroy();
      this.reticles.delete(id);
    }
  }

  /** Each hired soldier stands on the ground around the tower: a body, a shadow and an aimable weapon arm. */
  private syncWatchmen(state: GameState): void {
    for (const w of state.watchmen) {
      if (this.rigs.has(w.id)) continue;
      const slot = WATCHMEN[w.kind].slot;
      const x = FIELD.towerX + slot.x;
      const y = FIELD.towerY + slot.y;
      const rig = new WatchmanRig(this, w.id, w.kind, x, y);
      this.rigs.set(w.id, rig);
      this.rigByKind.set(w.kind, rig);
      this.watchmanSprites.set(w.id, rig.body);
      if (this.time.now > 800) {
        // A soldier bought mid-run drops onto the ground with a puff of sparks (the weapon follows the body).
        for (const part of [rig.body, rig.shadow]) {
          const toY = part.y;
          part.setAlpha(0).setY(toY - 24);
          this.tweens.add({ targets: part, alpha: 1, y: toY, duration: 320, ease: 'bounce.out' });
        }
        this.sparks.explode(12, x, y - 10);
      }
    }
  }

  /** Point every soldier's weapon at what it would shoot next (or let it rest) and play its motion. */
  private aimWatchmen(state: GameState, now: number, delta: number): void {
    for (const rig of this.rigs.values()) {
      const range = WATCHMEN[rig.kind].range;
      const order = state.watchmen.find((w) => w.id === rig.id)?.focus;
      let target: Enemy | null = null;
      let best = Infinity;
      for (const e of state.enemies) {
        if (e.id === order && e.hp > 0 && (e.x - FIELD.towerX) ** 2 + (e.y - FIELD.towerY) ** 2 <= range * range) {
          target = e; // an ordered target wins over the usual choice
          best = -Infinity;
          continue;
        }
        if (e.hp <= 0 || e.y < 0) continue;
        const d = (e.x - FIELD.towerX) ** 2 + (e.y - FIELD.towerY) ** 2;
        if (d > range * range) continue;
        // The sniper tracks the toughest enemy; everyone else the closest.
        const score = rig.kind === 'mothHunter' ? -e.hp : d;
        if (score < best) {
          best = score;
          target = e;
        }
      }
      rig.setUpgrades(state.upgrades);
      rig.update(now, delta, target);
    }
  }

  /** Burning puddles and Ember Walls: a glowing patch plus a fire emitter per zone. */
  private syncZones(state: GameState, now: number): void {
    const live = new Set<number>();
    for (const z of state.zones) {
      live.add(z.id);
      let fx = this.zoneFx.get(z.id);
      if (!fx) {
        const rect = this.add.rectangle(z.x + z.w / 2, z.y + z.h / 2, z.w, z.h, z.kind === 'wall' ? 0xff6a2a : 0xff9a3d, 0.35).setDepth(3);
        const fire = this.add.particles(z.x, z.y, 'spark', {
          emitZone: rectZone(z.w, z.h),
          lifespan: { min: 300, max: 700 },
          speedY: { min: -60, max: -20 },
          scale: { start: 0.9, end: 0 },
          alpha: { start: 0.9, end: 0 },
          color: [0xffe08a, 0xff8a3d, 0xe8421c],
          frequency: 40,
          blendMode: 'ADD',
        }).setDepth(7);
        fx = { rect, fire };
        this.zoneFx.set(z.id, fx);
      }
      fx.rect.setAlpha(0.3 + 0.12 * Math.sin(now / 110 + z.x));
    }
    for (const [id, fx] of this.zoneFx) {
      if (live.has(id)) continue;
      fx.rect.destroy();
      fx.fire.destroy();
      this.zoneFx.delete(id);
    }
  }

  /** Powder Kegs and Mourner graves as small Phaser shapes. */
  private syncBombsAndGraves(state: GameState): void {
    const liveBombs = new Set<number>();
    for (const b of state.bombs) {
      liveBombs.add(b.id);
      let o = this.bombFx.get(b.id);
      if (!o) {
        o = this.add.circle(b.x, b.y, 8, 0x3a2a1a).setStrokeStyle(2, 0xff8a3d).setDepth(6);
        this.tweens.add({ targets: o, scale: { from: 1, to: 1.35 }, duration: 160, yoyo: true, repeat: -1 });
        this.bombFx.set(b.id, o);
      }
    }
    for (const [id, o] of this.bombFx) {
      if (liveBombs.has(id)) continue;
      this.tweens.killTweensOf(o);
      o.destroy();
      this.bombFx.delete(id);
    }
    const liveGraves = new Set<number>();
    for (const g of state.graves) {
      liveGraves.add(g.id);
      if (!this.graveFx.has(g.id)) this.graveFx.set(g.id, this.add.ellipse(g.x, g.y + 8, 22, 9, 0x2a4f58, 0.85).setStrokeStyle(1, 0x7fd0c4).setDepth(3));
    }
    for (const [id, o] of this.graveFx) {
      if (liveGraves.has(id)) continue;
      o.destroy();
      this.graveFx.delete(id);
    }
  }

  /** Mood: Snuffers and the boss's darkness shrink the lantern and dim the night. */
  private syncMood(state: GameState): void {
    const dimmed = state.enemies.some((e) => e.kind === 'snuffer' && (e.x - FIELD.towerX) ** 2 + (e.y - FIELD.towerY) ** 2 <= 260 ** 2) || bossPhase(state.enemies) === 3;
    this.darkness += ((dimmed ? 1 : 0) - this.darkness) * 0.06;
    const mix = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.IntegerToColor(AMBIENT_DAY), Phaser.Display.Color.IntegerToColor(AMBIENT_DARK), 100, Math.round(this.darkness * 100));
    this.lights.setAmbientColor(Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b));
    this.lantern.radius = Phaser.Math.Linear(LANTERN.radius, LANTERN.darkRadius, this.darkness);
    if (this.vignette) this.vignette.strength = 0.35 + 0.35 * this.darkness;
    this.shield.setVisible(state.shield > 0);
    const hpRatio = Math.max(0.2, state.towerHp / towerMaxHp(state.upgrades));
    this.lantern.color.set(1, 0.55 + 0.15 * hpRatio, 0.2 + 0.15 * hpRatio); // the wick pales as the tower weakens
    const frozen = state.enemies.some((e) => state.time < e.frozenUntil);
    this.frost.setAlpha(Phaser.Math.Linear(this.frost.alpha, frozen ? 0.1 : 0, 0.1));
  }

  // ------------------------------------------------------------------- events
  /** Turn an engine event into feedback. */
  private onEvent(e: GameEvent): void {
    switch (e.type) {
      case 'enemyHit':
        this.flashUntil.set(e.enemyId, this.time.now + 70);
        this.unitFire(e);
        this.float(e.x, e.y - 18, String(Math.round(e.damage)), '#ffe9b0');
        break;
      case 'enemyDied':
        this.deathGhost(e.kind, e.x, e.y);
        this.sparks.explode(10, e.x, e.y);
        this.coins.explode(1, e.x, e.y);
        this.float(e.x, e.y - 8, `+${e.coins}`, '#f4c04a');
        break;
      case 'towerHit':
        if (!this.reducedMotion) {
          this.cameras.main.shake(90, 0.004);
          this.hurt.setAlpha(0.18);
          this.tweens.add({ targets: this.hurt, alpha: 0, duration: 220 });
        }
        break;
      case 'towerFell':
        if (!this.reducedMotion) this.cameras.main.flash(300, 255, 200, 120);
        break;
      case 'towerHealed': {
        const slot = WATCHMEN.chandler.slot;
        this.heal.explode(3, FIELD.towerX + slot.x, FIELD.towerY + slot.y - 24);
        this.rigByKind.get('chandler')?.raise();
        this.float(FIELD.towerX, FIELD.towerY - 110, `+${Math.round(e.amount)}`, '#8ff0a4');
        break;
      }
      case 'shockwave':
        this.ring(e.x, e.y - 30, e.radius, 0xffe9b0);
        this.swing('bellringer');
        break;
      case 'bombExploded':
        this.ring(e.x, e.y, e.radius, 0xff8a3d);
        this.sparks.explode(26, e.x, e.y);
        this.flashLight(e.x, e.y, 220, 0xff8a3d);
        if (!this.reducedMotion) this.cameras.main.shake(140, 0.006);
        break;
      case 'taskClaimed':
        this.coins.explode(Math.min(24, 6 + Math.floor(e.reward / 25)), FIELD.towerX, FIELD.towerY - 150);
        this.float(FIELD.towerX, FIELD.towerY - 170, `+${e.reward}`, '#ffe58a');
        this.flashLight(FIELD.towerX, FIELD.towerY - 150, 200, 0xffe08a);
        break;
      case 'upgradeBought':
        this.visuals.pop(FIELD.towerX, FIELD.towerY - 60, 0xffe9b0);
        break;
      case 'enemyRevived':
        this.sparks.explode(8, e.x, e.y);
        break;
      case 'bossPhase':
        if (!this.reducedMotion) {
          this.cameras.main.shake(300, 0.01);
          this.cameras.main.flash(250, 160, 80, 220);
        }
        break;
      case 'skillUsed':
        this.onSkill(e.id, e.x, e.y);
        break;
      default:
        break;
    }
  }

  /** A light streak (pooled in a Group, faded by a tween). `duration` is how long it lingers. */
  private beam(x0: number, y0: number, x1: number, y1: number, width: number, tint: number, duration = 110): void {
    const img = this.beamGroup.get(x0, y0, 'beam') as Phaser.GameObjects.Image | null;
    if (!img) return;
    img
      .setActive(true)
      .setVisible(true)
      .setOrigin(0, 0.5)
      .setPosition(x0, y0)
      .setRotation(Phaser.Math.Angle.Between(x0, y0, x1, y1))
      .setDisplaySize(Phaser.Math.Distance.Between(x0, y0, x1, y1), width)
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(1)
      .setDepth(15);
    this.tweens.add({ targets: img, alpha: 0, duration, onComplete: () => this.beamGroup.killAndHide(img) });
  }

  /** A quick additive flash, used for muzzle flashes. */
  private flashAt(x: number, y: number, tint: number, scale: number): void {
    const f = this.add.image(x, y, 'softGlow').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(16).setScale(scale * 0.5);
    this.tweens.add({ targets: f, scale: scale * 1.2, alpha: 0, duration: 140, onComplete: () => f.destroy() });
  }

  /**
   * Show a shot leaving the soldier who fired it. Each role has its own look:
   * Lamplighter bolts, Moth Hunter long tracers, Tinker lobbed flasks, Bellringer
   * ringing. Skill hits (no soldier) fall back to a plain streak.
   */
  private unitFire(e: Extract<GameEvent, { type: 'enemyHit' }>): void {
    const style = this.visuals.beamStyle();
    // The shot leaves the weapon itself: aim the barrel at the target first, then read its tip.
    const rig = e.source ? this.rigByKind.get(e.source) : undefined;
    rig?.fire(e.x, e.y, this.time.now);
    const from = rig && e.source !== 'bellringer' ? rig.tip() : { x: e.fromX, y: e.fromY };
    switch (e.source) {
      case 'lamplighter':
        this.beam(from.x, from.y, e.x, e.y, style.width, style.tint);
        this.flashAt(from.x, from.y, style.tint, 0.7);
        this.sparks.explode(style.sparks, e.x, e.y);
        break;
      case 'mothHunter':
        // A thin, bright tracer that lingers, with a big muzzle flash.
        this.beam(from.x, from.y, e.x, e.y, 1.6, 0xd8ecff, 260);
        this.flashAt(from.x, from.y, 0xcfe8ff, 1.3);
        this.sparks.explode(5 + Math.floor(style.sparks / 2), e.x, e.y);
        break;
      case 'tinker': {
        // Lob an oil flask in an arc; only one flies per throw even if the splash hits several.
        if (this.time.now - this.lastLob > 120) {
          this.lastLob = this.time.now;
          const flask = this.add.image(from.x, from.y, 'flask').setDepth(16);
          this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: 300,
            onUpdate: (tw) => {
              const t = tw.getValue() ?? 0;
              flask.setPosition(Phaser.Math.Linear(from.x, e.x, t), Phaser.Math.Linear(from.y, e.y, t) - Math.sin(Math.PI * t) * 70).setRotation(t * 9);
            },
            onComplete: () => {
              flask.destroy();
              this.ring(e.x, e.y, 40, 0xff8a3d);
              this.sparks.explode(14, e.x, e.y);
            },
          });
        }
        break;
      }
      case 'bellringer':
        this.sparks.explode(4, e.x, e.y);
        break;
      default:
        this.beam(from.x, from.y, e.x, e.y, style.width, style.tint);
        this.sparks.explode(style.sparks, e.x, e.y);
        break;
    }
  }

  /** The Bellringer swings their bell when a shockwave rings out. */
  private swing(kind: WatchmanKind): void {
    const rig = this.rigByKind.get(kind);
    if (!rig) return;
    rig.swing();
    const tip = rig.tip();
    this.ring(tip.x, tip.y, 26, 0xffe9b0);
  }

  /** A white copy of the enemy that swells and dissolves where it fell. */
  private deathGhost(kind: EnemyKind, x: number, y: number): void {
    const boss = ENEMIES[kind].boss;
    const ghost = this.add.sprite(x, y, `enemy-${kind}-0`).setLighting(true).setTint(0xffffff).setTintMode(Phaser.TintModes.FILL).setDepth(5.5).setScale(boss ? 1.15 : 1);
    this.tweens.add({
      targets: ghost,
      scale: ghost.scale * (boss ? 1.6 : 1.35),
      alpha: 0,
      y: y - 10,
      angle: Phaser.Math.Between(-20, 20),
      duration: boss ? 650 : 260,
      ease: 'quad.out',
      onComplete: () => ghost.destroy(),
    });
  }

  /** Floating number: a pooled Text that a tween lifts and fades. */
  private float(x: number, y: number, label: string, color: string): void {
    const text =
      this.floatPool.pop() ??
      this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(30);
    text.setText(label).setColor(color).setPosition(x, y).setAlpha(1).setVisible(true);
    this.tweens.add({
      targets: text,
      y: y - 18,
      alpha: 0,
      duration: 650,
      ease: 'quad.out',
      onComplete: () => {
        text.setVisible(false);
        this.floatPool.push(text);
      },
    });
  }

  /** A ring that expands and fades (shockwaves, explosions). */
  private ring(x: number, y: number, radius: number, color: number): void {
    const ring = this.add.circle(x, y, 8, color, 0).setStrokeStyle(3, color, 0.9).setDepth(25);
    this.tweens.add({ targets: ring, radius, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
  }

  /** A brief extra Light for explosions; removed when its tween ends. */
  private flashLight(x: number, y: number, radius: number, color: number): void {
    const light = this.lights.addLight(x, y, radius, color, 2.5);
    this.tweens.add({ targets: light, intensity: 0, duration: 300, onComplete: () => this.lights.removeLight(light) });
  }

  /** One-shot particle burst that cleans itself up: `make` configures the emitter, it runs for `ms`. */
  private burstEmitter(x: number, y: number, config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig, ms: number): void {
    const emitter = this.add.particles(x, y, 'spark', config).setDepth(21);
    this.time.delayedCall(ms, () => emitter.stop());
    this.time.delayedCall(ms + 1200, () => emitter.destroy());
  }

  /** A big, slow glow that swells and fades (sun, frost bloom). */
  private bloom(x: number, y: number, tint: number, from: number, to: number, ms: number, alpha = 0.9): void {
    const g = this.add.image(x, y, 'softGlow').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(25).setScale(from).setAlpha(alpha);
    this.tweens.add({ targets: g, scale: to, alpha: 0, duration: ms, ease: 'quad.out', onComplete: () => g.destroy() });
  }

  /** Tint every soldier for `ms` (Second Wind's golden haste). */
  private hasteGlow(ms: number): void {
    for (const rig of this.rigs.values()) {
      for (const part of rig.parts()) part.setTint(0xffe08a);
      this.tweens.add({ targets: rig.body, alpha: { from: 1, to: 0.8 }, duration: 200, yoyo: true, repeat: Math.floor(ms / 400) });
      this.time.delayedCall(ms, () => rig.parts().forEach((part) => part.clearTint()));
    }
  }

  /** Each skill gets its own spectacle so pressing it clearly changes the battlefield. */
  private onSkill(id: string, x: number, y: number): void {
    const tower = { x: FIELD.towerX, y: FIELD.towerY - 72 };
    switch (id) {
      case 'flareRain':
        // Flares streak down across the whole field.
        this.burstEmitter(FIELD.width / 2, -10, {
          emitZone: rectZone(FIELD.width, 4),
          lifespan: 800,
          speedY: { min: 380, max: 620 },
          speedX: { min: -30, max: 30 },
          scale: { start: 1.4, end: 0.2 },
          alpha: { start: 1, end: 0 },
          color: [0xfff3b0, 0xff9a3d, 0xe8421c],
          frequency: 18,
          blendMode: 'ADD',
        }, 700);
        this.flashLight(FIELD.width / 2, 200, 420, 0xff9a3d);
        break;
      case 'stillfrost':
        this.frost.setAlpha(0.35);
        this.ring(tower.x, tower.y, 220, 0xbfe6ff);
        this.bloom(tower.x, tower.y, 0x8fd0ff, 1, 9, 700, 0.8);
        // Snow drifts down while the Hollow are frozen.
        this.burstEmitter(FIELD.width / 2, -10, {
          emitZone: rectZone(FIELD.width, 4),
          lifespan: 2600,
          speedY: { min: 60, max: 130 },
          speedX: { min: -25, max: 25 },
          scale: { start: 0.9, end: 0.4 },
          alpha: { start: 0.9, end: 0 },
          tint: 0xdff4ff,
          frequency: 28,
        }, 2200);
        if (!this.reducedMotion) this.cameras.main.flash(180, 150, 210, 255);
        break;
      case 'dawnbreak': {
        const beam = this.add.rectangle(FIELD.towerX, FIELD.towerY - 80, 14, FIELD.height, 0xfff0c2, 0.85).setOrigin(0.5, 1).setDepth(26).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: beam, scaleX: 40, alpha: 0, duration: 500, onComplete: () => beam.destroy() });
        this.bloom(tower.x, tower.y - 40, 0xffe58a, 2, 14, 900);
        this.ring(tower.x, tower.y, 300, 0xfff0c2);
        this.flashLight(FIELD.towerX, FIELD.towerY - 200, 600, 0xfff0c2);
        this.burstEmitter(tower.x, tower.y - 40, { speed: { min: 80, max: 420 }, angle: { min: 200, max: 340 }, lifespan: 900, scale: { start: 1.2, end: 0 }, color: [0xffffff, 0xffe58a, 0xffa43d], blendMode: 'ADD', frequency: 8 }, 400);
        if (!this.reducedMotion) {
          this.cameras.main.flash(260, 255, 240, 190);
          this.cameras.main.shake(300, 0.005);
        }
        break;
      }
      case 'powderKeg': {
        // A keg lands with a hissing fuse until the engine's bomb goes off.
        this.ring(x, y, SKILL_FX.powderKeg.radius / 3, 0xffe08a);
        const keg = this.add.container(x, y - 90).setDepth(18);
        keg.add(this.add.rectangle(0, 0, 16, 18, 0x7a4a26).setStrokeStyle(2, 0x1b1424));
        keg.add(this.add.rectangle(0, -4, 16, 3, 0x2b2b3a));
        keg.add(this.add.rectangle(0, 5, 16, 3, 0x2b2b3a));
        const fuse = this.add.image(0, -13, 'spark').setTint(0xffd34d).setBlendMode(Phaser.BlendModes.ADD).setScale(1.6);
        keg.add(fuse);
        this.tweens.add({ targets: keg, y, duration: 260, ease: 'bounce.out' });
        this.tweens.add({ targets: fuse, scale: { from: 1.2, to: 2.4 }, duration: 120, yoyo: true, repeat: -1 });
        this.time.delayedCall(SKILL_FX.powderKeg.delay * 1000, () => keg.destroy());
        break;
      }
      case 'emberWall': {
        // The wall ignites outward from its centre.
        const half = SKILL_FX.emberWall.width / 2;
        this.sparks.explode(30, x, y);
        this.flashLight(x, y, 260, 0xff6a2a);
        this.burstEmitter(x, y, { emitZone: rectZone(SKILL_FX.emberWall.width, 6), speedY: { min: -140, max: -60 }, lifespan: 600, scale: { start: 1.1, end: 0 }, color: [0xffe08a, 0xff6a2a], frequency: 14, blendMode: 'ADD' }, 500);
        this.ring(x - half, y, 18, 0xff8a3d);
        this.ring(x + half, y, 18, 0xff8a3d);
        break;
      }
      case 'secondWind':
        this.ring(tower.x, tower.y, 90, 0xffc766);
        this.time.delayedCall(140, () => this.ring(tower.x, tower.y, 150, 0xffe08a));
        this.flashLight(tower.x, tower.y, 360, 0xffc766);
        this.hasteGlow(SKILL_FX.secondWind.seconds * 1000);
        this.burstEmitter(tower.x, FIELD.towerY, { emitZone: rectZone(120, 6), speedY: { min: -200, max: -90 }, lifespan: 700, scale: { start: 1, end: 0 }, color: [0xfff3a8, 0xffb21f], frequency: 16, blendMode: 'ADD' }, 600);
        break;
      default:
        break;
    }
  }
}
