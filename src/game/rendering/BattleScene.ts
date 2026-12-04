import Phaser from 'phaser';
import { ENEMIES } from '@/data/enemies';
import { FIELD } from '@/data/balance';
import { SKILL_FX } from '@/data/skills';
import { WATCHMEN } from '@/data/watchmen';
import { bossPhase } from '@/game/engine';
import { towerMaxHp } from '@/game/engine/stats';
import type { GameSession } from '@/game/session/session';
import type { Enemy, EnemyKind, GameEvent, GameState, WatchmanKind } from '@/types/game';
import { drawEnemyShape, drawScenery, drawUpgradeArt, drawWatchmanShape } from './art';
import { UpgradeVisuals } from './upgradeVisuals';

/** Scene key. */
export const BATTLE_SCENE_KEY = 'battle';

/** Where coins fly to: roughly under the HUD coin counter. */
const COIN_TARGET = { x: 52, y: 22 } as const;
const AMBIENT_DAY = 0xa59cd8;
const AMBIENT_DARK = 0x4a4478;
const LANTERN = { x: FIELD.towerX, y: FIELD.towerY - 72, radius: 600, darkRadius: 340 } as const;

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
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly wobble = new Map<number, Phaser.Tweens.Tween>();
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
  private lantern!: Phaser.GameObjects.Light;
  private visuals!: UpgradeVisuals;
  private mist!: Phaser.GameObjects.TileSprite;
  private shield!: Phaser.GameObjects.Arc;
  private hurt!: Phaser.GameObjects.Rectangle;
  private frost!: Phaser.GameObjects.Rectangle;
  private vignette?: Phaser.Filters.Vignette;
  private darkness = 0;
  private unsubscribe?: () => void;
  private reducedMotion = false;

  constructor(session: GameSession) {
    super({ key: BATTLE_SCENE_KEY });
    this.session = session;
  }

  /** Build textures, lighting, particles, scenery and subscribe to engine events. */
  create(): void {
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.makeTextures();
    this.lights.enable().setAmbientColor(AMBIENT_DAY);
    this.buildScenery();
    this.buildEmitters();
    this.registry.set('reducedMotion', this.reducedMotion);
    this.visuals = new UpgradeVisuals(this);

    this.enemyGroup = this.add.group({ classType: Phaser.GameObjects.Image, maxSize: 160 });
    this.beamGroup = this.add.group({ classType: Phaser.GameObjects.Image, maxSize: 24 });

    this.hurt = this.add.rectangle(FIELD.width / 2, FIELD.height / 2, FIELD.width, FIELD.height, 0xff2a2a, 0).setDepth(50);
    this.frost = this.add.rectangle(FIELD.width / 2, FIELD.height / 2, FIELD.width, FIELD.height, 0x8fd0ff, 0).setDepth(41);
    this.shield = this.add.circle(FIELD.towerX, FIELD.towerY - 40, 62).setStrokeStyle(2, 0x8fd0ff, 0.7).setVisible(false).setDepth(9);
    this.tweens.add({ targets: this.shield, scale: { from: 0.97, to: 1.03 }, duration: 700, yoyo: true, repeat: -1 });

    // Mood: a vignette closes in during the boss's darkness phase.
    this.vignette = this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.95, 0.35);

    this.unsubscribe = this.session.subscribeEvents((e) => this.onEvent(e));
    // Unsubscribe when the scene is torn down so StrictMode remounts do not leak listeners.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsubscribe?.());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.unsubscribe?.());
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
      bake(`enemy-${kind}`, size, size, () => drawEnemyShape(g, kind, size / 2));
    }
    for (const kind of Object.keys(WATCHMEN) as WatchmanKind[]) bake(`watchman-${kind}`, 24, 34, () => drawWatchmanShape(g, kind));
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

    this.lantern = this.lights.addLight(LANTERN.x, LANTERN.y, LANTERN.radius, 0xffb347, 2);
    this.tweens.add({ targets: this.lantern, intensity: { from: 1.7, to: 2.3 }, duration: 650, yoyo: true, repeat: -1, ease: 'sine.inout' });
    this.add.image(LANTERN.x, LANTERN.y - 2, 'lanternGlow').setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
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
      sprite = this.enemyGroup.get(e.x, e.y, `enemy-${e.kind}`) as Phaser.GameObjects.Image | null ?? undefined;
      if (!sprite) return; // pool exhausted: skip drawing rather than grow without bound
      sprite.setTexture(`enemy-${e.kind}`).setLighting(true).setActive(true).setVisible(true).setScale(1).setAngle(0);
      this.sprites.set(e.id, sprite);
      this.wobble.set(
        e.id,
        this.tweens.add(
          def.flying
            ? { targets: sprite, angle: { from: -9, to: 9 }, duration: 180 + (e.id % 5) * 15, yoyo: true, repeat: -1 }
            : { targets: sprite, scaleY: { from: 0.93, to: 1.07 }, scaleX: { from: 1.05, to: 0.95 }, duration: (def.boss ? 520 : 260) + (e.id % 7) * 20, yoyo: true, repeat: -1, ease: 'sine.inout' },
        ),
      );
    }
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
  private recycleEnemy(id: number, sprite: Phaser.GameObjects.Image): void {
    this.wobble.get(id)?.remove();
    this.wobble.delete(id);
    sprite.clearTint().setScale(1).setAngle(0);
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

  /** One figure per hired watchman; stars make them a little bigger. */
  private syncWatchmen(state: GameState): void {
    for (const w of state.watchmen) {
      let img = this.watchmanSprites.get(w.id);
      if (!img) {
        img = this.add.image(0, 0, `watchman-${w.kind}`).setDepth(4).setLighting(true);
        this.watchmanSprites.set(w.id, img);
      }
      // The Lamplighter stands on the tower's balcony; the rest line the ground.
      const y = w.kind === 'lamplighter' ? FIELD.towerY - 74 : FIELD.towerY - 8;
      img.setPosition(FIELD.towerX + WATCHMEN[w.kind].slotX, y).setScale(1 + (w.stars - 1) * 0.12);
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
        this.beam(e.fromX, e.fromY, e.x, e.y);
        this.sparks.explode(this.visuals.beamStyle().sparks, e.x, e.y);
        this.float(e.x, e.y - 18, String(Math.round(e.damage)), '#ffe9b0');
        this.kick(e.fromX);
        break;
      case 'enemyDied':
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
      case 'towerHealed':
        this.float(FIELD.towerX, FIELD.towerY - 110, `+${Math.round(e.amount)}`, '#8ff0a4');
        break;
      case 'shockwave':
        this.ring(e.x, e.y - 30, e.radius, 0xffe9b0);
        break;
      case 'bombExploded':
        this.ring(e.x, e.y, e.radius, 0xff8a3d);
        this.sparks.explode(26, e.x, e.y);
        this.flashLight(e.x, e.y, 220, 0xff8a3d);
        if (!this.reducedMotion) this.cameras.main.shake(140, 0.006);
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

  /** A short light streak from the lantern to the target, pooled in a Group and faded by a tween. */
  private beam(x0: number, y0: number, x1: number, y1: number): void {
    const img = this.beamGroup.get(x0, y0, 'beam') as Phaser.GameObjects.Image | null;
    if (!img) return;
    const len = Phaser.Math.Distance.Between(x0, y0, x1, y1);
    img
      .setActive(true)
      .setVisible(true)
      .setOrigin(0, 0.5)
      .setPosition(x0, y0)
      .setRotation(Phaser.Math.Angle.Between(x0, y0, x1, y1))
      .setDisplaySize(len, this.visuals.beamStyle().width)
      .setTint(this.visuals.beamStyle().tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(1)
      .setDepth(15);
    this.tweens.add({ targets: img, alpha: 0, duration: 110, onComplete: () => this.beamGroup.killAndHide(img) });
  }

  /** The watchman whose muzzle fired recoils for a moment. */
  private kick(fromX: number): void {
    for (const img of this.watchmanSprites.values()) {
      if (Math.abs(img.x - fromX) < 1 && !this.tweens.isTweening(img)) {
        this.tweens.add({ targets: img, scaleY: { from: img.scaleY * 0.88, to: img.scaleY }, duration: 120 });
      }
    }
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

  /** Visuals for skills that have no per-hit effect of their own. */
  private onSkill(id: string, x: number, y: number): void {
    switch (id) {
      case 'stillfrost':
        this.frost.setAlpha(0.35);
        break;
      case 'dawnbreak': {
        const beam = this.add.rectangle(FIELD.towerX, FIELD.towerY - 80, 14, FIELD.height, 0xfff0c2, 0.85).setOrigin(0.5, 1).setDepth(26).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: beam, scaleX: 40, alpha: 0, duration: 500, onComplete: () => beam.destroy() });
        this.flashLight(FIELD.towerX, FIELD.towerY - 200, 600, 0xfff0c2);
        if (!this.reducedMotion) this.cameras.main.flash(200, 255, 240, 190);
        break;
      }
      case 'powderKeg':
        this.ring(x, y, SKILL_FX.powderKeg.radius / 3, 0xffe08a);
        break;
      case 'secondWind':
        this.ring(FIELD.towerX, FIELD.towerY - 72, 90, 0xffc766);
        this.flashLight(FIELD.towerX, FIELD.towerY - 72, 360, 0xffc766);
        break;
      default:
        break;
    }
  }
}
