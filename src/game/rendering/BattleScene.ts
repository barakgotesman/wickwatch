import Phaser from 'phaser';
import { ENEMIES, SNUFFER } from '@/data/enemies';
import { WATCHMEN } from '@/data/watchmen';
import { SKILL_FX } from '@/data/skills';
import { FIELD } from '@/data/balance';
import { towerMaxHp } from '@/game/engine/stats';
import { bossPhase } from '@/game/engine';
import type { GameSession } from '@/game/session/session';
import type { Enemy, EnemyKind, GameEvent, GameState, WatchmanKind } from '@/types/game';

/** Scene key. */
export const BATTLE_SCENE_KEY = 'battle';

/** Where coins fly to: roughly under the HUD coin counter. */
const COIN_TARGET = { x: 52, y: 22 } as const;

interface Particle {
  readonly image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  /** Optional homing target (coins). */
  homing: boolean;
}

interface Beam {
  readonly line: Phaser.GameObjects.Graphics;
  life: number;
}

interface FloatText {
  readonly text: Phaser.GameObjects.Text;
  life: number;
}

/**
 * Phaser scene for the battlefield. It only draws: it reads state from the session,
 * turns engine events into effects, and never decides outcomes.
 */
export class BattleScene extends Phaser.Scene {
  private readonly session: GameSession;
  private readonly sprites = new Map<number, Phaser.GameObjects.Image>();
  private readonly hpBars = new Map<number, Phaser.GameObjects.Rectangle>();
  private readonly flashUntil = new Map<number, number>();
  private readonly spritePool: Phaser.GameObjects.Image[] = [];
  private readonly particles: Particle[] = [];
  private readonly particlePool: Phaser.GameObjects.Image[] = [];
  private readonly beams: Beam[] = [];
  private readonly beamPool: Phaser.GameObjects.Graphics[] = [];
  private readonly floats: FloatText[] = [];
  private readonly floatPool: Phaser.GameObjects.Text[] = [];
  private readonly watchmanSprites = new Map<number, Phaser.GameObjects.Image>();
  private fxLayer?: Phaser.GameObjects.Graphics;
  private dim?: Phaser.GameObjects.Rectangle;
  private frost?: Phaser.GameObjects.Rectangle;
  private glow?: Phaser.GameObjects.Image;
  private hurt?: Phaser.GameObjects.Rectangle;
  private unsubscribe?: () => void;
  private reducedMotion = false;

  constructor(session: GameSession) {
    super({ key: BATTLE_SCENE_KEY });
    this.session = session;
  }

  /** Build textures, static scenery and subscribe to engine events. */
  create(): void {
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.makeTextures();
    this.drawScenery();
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

    // Sync enemy sprites with state: create, move, recycle.
    const seen = new Set<number>();
    for (const e of state.enemies) {
      seen.add(e.id);
      this.syncEnemy(e, now);
    }
    for (const [id, sprite] of this.sprites) {
      if (!seen.has(id)) this.recycleEnemy(id, sprite);
    }

    // Lantern breathes; brighter with more hit points left and during Second Wind.
    if (this.glow) {
      const hpRatio = Math.max(0.15, state.towerHp / towerMaxHp(state.upgrades));
      const hasted = state.time < state.hasteUntil ? 0.25 : 0;
      this.glow.setAlpha(0.35 + 0.15 * Math.sin(now / 350) + 0.2 * Math.min(1, hpRatio) + hasted);
    }
    this.syncWatchmen(state);
    this.drawWorld(state, now);

    this.updateParticles(delta / 1000);
    this.updateBeams(delta / 1000);
    this.updateFloats(delta / 1000);
  }

  // ---------------------------------------------------------------- textures
  /** Bake small code-drawn textures once; sprites then share them. */
  private makeTextures(): void {
    const g = this.add.graphics();
    const baked = (key: string, w: number, h: number, draw: () => void) => {
      g.clear();
      draw();
      g.generateTexture(key, w, h);
    };
    for (const kind of Object.keys(ENEMIES) as EnemyKind[]) {
      for (const flash of [false, true]) {
        const size = ENEMIES[kind].radius * 2 + 12;
        baked(`enemy-${kind}${flash ? '-flash' : ''}`, size + 16, size + 16, () => this.drawEnemyShape(g, kind, flash, (size + 16) / 2));
      }
    }
    for (const kind of Object.keys(WATCHMEN) as WatchmanKind[]) {
      baked(`watchman-${kind}`, 24, 34, () => this.drawWatchmanShape(g, kind));
    }
    baked('spark', 8, 8, () => {
      g.fillStyle(0xffd27a, 1);
      g.fillCircle(4, 4, 3.5);
    });
    baked('coin', 10, 10, () => {
      g.fillStyle(0xf4c04a, 1);
      g.fillCircle(5, 5, 4.5);
      g.fillStyle(0xfff2b0, 1);
      g.fillCircle(4, 4, 1.8);
    });
    baked('glow', 256, 256, () => {
      // Many faint rings approximate a smooth radial falloff.
      for (let i = 48; i >= 1; i--) {
        g.fillStyle(0xffb347, 0.014);
        g.fillCircle(128, 128, (128 * i) / 48);
      }
    });
    g.destroy();
  }

  /** Night sky, ground, a handful of ruined rooftops, the tower and its lantern. */
  private drawScenery(): void {
    const g = this.add.graphics();
    // Sky: stacked bands, darker at the top.
    const bands = 16;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(
        new Phaser.Display.Color(8, 7, 20),
        new Phaser.Display.Color(46, 30, 52),
        1,
        t,
      );
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      g.fillRect(0, (FIELD.height / bands) * i, FIELD.width, FIELD.height / bands + 1);
    }
    // Distant ruined skyline.
    g.fillStyle(0x15111f, 1);
    const roofs = [0, 40, 95, 150, 215, 270, 320];
    roofs.forEach((x, i) => {
      const h = 60 + ((i * 37) % 55);
      g.fillRect(x, 470 - h, 46, h + 60);
      g.fillTriangle(x - 2, 470 - h, x + 48, 470 - h, x + 23, 470 - h - 22);
    });
    // Ground.
    g.fillStyle(0x0d0a14, 1);
    g.fillRect(0, FIELD.towerY - 6, FIELD.width, FIELD.height - FIELD.towerY + 6);
    g.fillStyle(0x1a1526, 1);
    g.fillRect(0, FIELD.towerY - 6, FIELD.width, 3);
    // Tower body.
    g.fillStyle(0x2a2338, 1);
    g.fillRect(FIELD.towerX - 22, FIELD.towerY - 52, 44, 60);
    g.fillStyle(0x3a3150, 1);
    g.fillRect(FIELD.towerX - 26, FIELD.towerY - 60, 52, 10);
    // Lantern room.
    g.fillStyle(0xffc766, 1);
    g.fillRect(FIELD.towerX - 9, FIELD.towerY - 84, 18, 24);
    g.fillStyle(0xfff0c2, 1);
    g.fillRect(FIELD.towerX - 4, FIELD.towerY - 79, 8, 14);
    g.fillStyle(0x3a3150, 1);
    g.fillTriangle(FIELD.towerX - 14, FIELD.towerY - 84, FIELD.towerX + 14, FIELD.towerY - 84, FIELD.towerX, FIELD.towerY - 100);
    g.setDepth(0);

    this.glow = this.add
      .image(FIELD.towerX, FIELD.towerY - 72, 'glow')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.5)
      .setDepth(1);
    this.hurt = this.add.rectangle(FIELD.width / 2, FIELD.height / 2, FIELD.width, FIELD.height, 0xff2a2a, 0).setDepth(50);
    this.dim = this.add.rectangle(FIELD.width / 2, FIELD.height / 2, FIELD.width, FIELD.height, 0x000000, 0).setDepth(40);
    this.frost = this.add.rectangle(FIELD.width / 2, FIELD.height / 2, FIELD.width, FIELD.height, 0x8fd0ff, 0).setDepth(41);
    this.fxLayer = this.add.graphics().setDepth(3);
  }

  // ------------------------------------------------------------ enemy sprites
  /** Create or move the sprite (and tiny HP bar) for one enemy. */
  private syncEnemy(e: Enemy, now: number): void {
    let sprite = this.sprites.get(e.id);
    if (!sprite) {
      sprite = this.spritePool.pop() ?? this.add.image(0, 0, `enemy-${e.kind}`).setDepth(5);
      sprite.setVisible(true).setActive(true);
      this.sprites.set(e.id, sprite);
      const bar = this.add.rectangle(0, 0, 24, 3, e.kind === 'longNight' ? 0xb04bd8 : 0xe8553b).setDepth(6).setOrigin(0, 0.5);
      this.hpBars.set(e.id, bar);
    }
    // Slight bob so the Hollow feel alive without extra frames.
    const bob = Math.sin(now / 160 + e.id) * 1.5;
    sprite.setPosition(e.x, e.y + bob);
    sprite.setDepth(5 + e.y / 1000);
    const flashing = (this.flashUntil.get(e.id) ?? 0) > now;
    sprite.setTexture(`enemy-${e.kind}${flashing ? '-flash' : ''}`);
    // Frozen enemies look icy; stunned ones blink.
    if (this.session.getState().time < e.frozenUntil) sprite.setTint(0x8fd0ff);
    else if (this.session.getState().time < e.stunUntil) sprite.setTint(0xffe27a);
    else sprite.clearTint();
    const def = ENEMIES[e.kind];
    const barW = def.radius * 2;
    const bar = this.hpBars.get(e.id);
    if (bar) {
      const ratio = Math.max(0, e.hp / e.maxHp);
      bar.setVisible(ratio < 1 || def.boss).setPosition(e.x - def.radius, e.y - def.radius - 10).setSize(barW * ratio, def.boss ? 5 : 3);
    }
  }

  /** Return an enemy sprite to the pool. */
  private recycleEnemy(id: number, sprite: Phaser.GameObjects.Image): void {
    sprite.setVisible(false).setActive(false).clearTint();
    this.spritePool.push(sprite);
    this.sprites.delete(id);
    this.flashUntil.delete(id);
    this.hpBars.get(id)?.destroy();
    this.hpBars.delete(id);
  }

  // ------------------------------------------------------------------- events
  /** Turn an engine event into feedback. */
  private onEvent(e: GameEvent): void {
    switch (e.type) {
      case 'enemyHit':
        this.flashUntil.set(e.enemyId, this.time.now + 70);
        this.spawnBeam(e.fromX, e.fromY, e.x, e.y);
        this.spawnFloat(e.x, e.y - 18, String(Math.round(e.damage)), '#ffe9b0');
        this.burst(e.x, e.y, 3, 60, false);
        break;
      case 'enemyDied':
        this.burst(e.x, e.y, 8, 110, false);
        this.spawnCoin(e.x, e.y);
        this.spawnFloat(e.x, e.y - 8, `+${e.coins}`, '#f4c04a');
        break;
      case 'towerHit':
        if (!this.reducedMotion) {
          this.cameras.main.shake(90, 0.004);
          if (this.hurt) {
            this.hurt.setAlpha(0.18);
            this.tweens.add({ targets: this.hurt, alpha: 0, duration: 220 });
          }
        }
        break;
      case 'towerFell':
        if (!this.reducedMotion) this.cameras.main.flash(300, 255, 200, 120);
        break;
      case 'towerHealed':
        this.spawnFloat(FIELD.towerX, FIELD.towerY - 110, `+${Math.round(e.amount)}`, '#8ff0a4');
        break;
      case 'shockwave':
        this.ring(e.x, e.y - 30, e.radius, 0xffe9b0);
        break;
      case 'bombExploded':
        this.ring(e.x, e.y, e.radius, 0xff8a3d);
        this.burst(e.x, e.y, 18, 160, false);
        if (!this.reducedMotion) this.cameras.main.shake(140, 0.006);
        break;
      case 'enemyRevived':
        this.burst(e.x, e.y, 8, 70, false);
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

  private getParticleImage(texture: string): Phaser.GameObjects.Image {
    const img = this.particlePool.pop() ?? this.add.image(0, 0, texture).setDepth(20);
    return img.setTexture(texture).setVisible(true).setActive(true).setAlpha(1).setScale(1);
  }

  /** Small spark burst. Counts are capped by the pool growing only as needed. */
  private burst(x: number, y: number, count: number, speed: number, homing: boolean): void {
    if (this.particles.length > 220) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      const image = this.getParticleImage('spark').setPosition(x, y);
      this.particles.push({ image, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.35, maxLife: 0.35, homing });
    }
  }

  /** A coin that pops up, then flies to the HUD counter. */
  private spawnCoin(x: number, y: number): void {
    if (this.particles.length > 220) return;
    const image = this.getParticleImage('coin').setPosition(x, y);
    this.particles.push({ image, vx: (Math.random() - 0.5) * 60, vy: -90, life: 1.1, maxLife: 1.1, homing: true });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.image.setVisible(false).setActive(false);
        this.particlePool.push(p.image);
        this.particles.splice(i, 1);
        continue;
      }
      if (p.homing) {
        // After a short pop, accelerate toward the coin counter.
        const age = p.maxLife - p.life;
        if (age > 0.3) {
          const dx = COIN_TARGET.x - p.image.x;
          const dy = COIN_TARGET.y - p.image.y;
          const d = Math.hypot(dx, dy) || 1;
          const pull = 700 * dt;
          p.vx += (dx / d) * pull;
          p.vy += (dy / d) * pull;
          p.vx *= 0.94;
          p.vy *= 0.94;
          if (d < 14) p.life = 0;
        } else {
          p.vy += 260 * dt;
        }
      } else {
        p.image.setAlpha(p.life / p.maxLife);
      }
      p.image.x += p.vx * dt;
      p.image.y += p.vy * dt;
    }
  }

  // -------------------------------------------------------------------- beams
  /** Short-lived light streak from the lantern to the target. */
  private spawnBeam(x0: number, y0: number, x1: number, y1: number): void {
    const line = this.beamPool.pop() ?? this.add.graphics().setDepth(15);
    line.setVisible(true).setActive(true).clear();
    line.lineStyle(2, 0xffd27a, 0.9);
    line.lineBetween(x0, y0, x1, y1);
    line.setAlpha(1);
    this.beams.push({ line, life: 0.09 });
  }

  private updateBeams(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      if (!b) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.line.setVisible(false).setActive(false);
        this.beamPool.push(b.line);
        this.beams.splice(i, 1);
      } else {
        b.line.setAlpha(b.life / 0.09);
      }
    }
  }

  // ------------------------------------------------------------- floating text
  private spawnFloat(x: number, y: number, label: string, color: string): void {
    if (this.floats.length > 24) return;
    const text =
      this.floatPool.pop() ??
      this.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(30);
    text.setText(label).setColor(color).setPosition(x, y).setVisible(true).setActive(true).setAlpha(1);
    this.floats.push({ text, life: 0.7 });
  }

  private updateFloats(dt: number): void {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      if (!f) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.text.setVisible(false).setActive(false);
        this.floatPool.push(f.text);
        this.floats.splice(i, 1);
      } else {
        f.text.y -= 24 * dt;
        f.text.setAlpha(Math.min(1, f.life / 0.3));
      }
    }
  }

  // ------------------------------------------------------------ enemy shapes
  /** Draw one Hollow silhouette centred at `c`. Each kind has its own readable shape. */
  private drawEnemyShape(g: Phaser.GameObjects.Graphics, kind: EnemyKind, flash: boolean, c: number): void {
    const r = ENEMIES[kind].radius;
    const body = flash ? 0xffffff : { shambler: 0x3b3160, skitter: 0x4a2f5e, bulwark: 0x2f3a52, gloamMoth: 0x3a3a68, snuffer: 0x55556a, mourner: 0x2a4f58, longNight: 0x24103c }[kind];
    const rim = flash ? 0xffffff : { shambler: 0x8a7fc4, skitter: 0xc47fa8, bulwark: 0x7f9ac4, gloamMoth: 0x9aa0e8, snuffer: 0xb8b8d0, mourner: 0x7fd0c4, longNight: 0xb04bd8 }[kind];
    const eye = flash ? 0xffffff : kind === 'longNight' ? 0xff4d6d : 0xffe08a;
    g.fillStyle(rim, 1);
    if (kind === 'gloamMoth') {
      g.fillTriangle(c, c, c - r - 6, c - r, c - r + 2, c + r * 0.6);
      g.fillTriangle(c, c, c + r + 6, c - r, c + r - 2, c + r * 0.6);
      g.fillStyle(body, 1);
      g.fillTriangle(c, c, c - r - 3, c - r + 2, c - r + 3, c + r * 0.4);
      g.fillTriangle(c, c, c + r + 3, c - r + 2, c + r - 3, c + r * 0.4);
      g.fillEllipse(c, c, r * 0.9, r * 1.5);
    } else if (kind === 'skitter') {
      g.fillEllipse(c, c, r * 2 + 3, r * 1.6 + 3);
      for (const dx of [-r, -r / 3, r / 3, r]) g.fillTriangle(c + dx - 2, c + r * 0.5, c + dx + 2, c + r * 0.5, c + dx * 1.5, c + r * 1.4);
      g.fillStyle(body, 1);
      g.fillEllipse(c, c, r * 2, r * 1.6);
    } else if (kind === 'bulwark') {
      g.fillRoundedRect(c - r - 2, c - r - 2, r * 2 + 4, r * 2 + 6, 6);
      g.fillStyle(body, 1);
      g.fillRoundedRect(c - r, c - r, r * 2, r * 2 + 2, 5);
      g.fillStyle(rim, 1);
      g.fillRect(c - r + 3, c - 2, r * 2 - 6, 3); // armour plate
    } else if (kind === 'mourner') {
      g.fillTriangle(c, c - r - 2, c - r - 3, c + r + 4, c + r + 3, c + r + 4);
      g.fillStyle(body, 1);
      g.fillTriangle(c, c - r, c - r, c + r + 2, c + r, c + r + 2);
    } else if (kind === 'longNight') {
      g.fillEllipse(c, c, r * 2 + 6, r * 2.1 + 6);
      g.fillTriangle(c - r, c - r * 0.6, c - r * 0.6, c - r * 1.5, c - r * 0.2, c - r * 0.7);
      g.fillTriangle(c + r, c - r * 0.6, c + r * 0.6, c - r * 1.5, c + r * 0.2, c - r * 0.7);
      g.fillStyle(body, 1);
      g.fillEllipse(c, c, r * 2, r * 2.1);
    } else {
      g.fillEllipse(c, c, r * 2 + 4, r * 2.1 + 4);
      g.fillStyle(body, 1);
      g.fillEllipse(c, c, r * 2, r * 2.1);
      g.fillCircle(c - r * 0.45, c + r * 1.05, 4);
      g.fillCircle(c + r * 0.55, c + r * 1.1, 4);
    }
    if (kind === 'snuffer') {
      g.fillStyle(0x000000, 0.5);
      g.fillCircle(c, c - r - 4, 4); // smoke wisp
    }
    g.fillStyle(eye, 1);
    const ey = kind === 'mourner' ? c : c - r * 0.1;
    g.fillCircle(c - r * 0.3, ey, kind === 'longNight' ? 4 : 2.4);
    g.fillCircle(c + r * 0.3, ey, kind === 'longNight' ? 4 : 2.4);
  }

  /** Little figure standing beside the tower, one colour per role. */
  private drawWatchmanShape(g: Phaser.GameObjects.Graphics, kind: WatchmanKind): void {
    const col = { lamplighter: 0xffc766, bellringer: 0xd8b4fe, mothHunter: 0x8fd0ff, tinker: 0xff8a5c, chandler: 0x8ff0a4 }[kind];
    g.fillStyle(0x1a1526, 1);
    g.fillRoundedRect(5, 12, 14, 20, 4);
    g.fillStyle(col, 1);
    g.fillCircle(12, 9, 6);
    g.fillRect(8, 18, 8, 3);
    if (kind === 'bellringer') g.fillCircle(19, 22, 3);
    if (kind === 'mothHunter') g.fillRect(14, 16, 9, 2);
    if (kind === 'tinker') g.fillRect(2, 20, 5, 6);
    if (kind === 'chandler') g.fillRect(17, 14, 3, 8);
  }

  /** Keep one figure per hired watchman, with a star pip row. */
  private syncWatchmen(state: GameState): void {
    for (const w of state.watchmen) {
      let img = this.watchmanSprites.get(w.id);
      if (!img) {
        img = this.add.image(0, 0, `watchman-${w.kind}`).setDepth(4);
        this.watchmanSprites.set(w.id, img);
      }
      const bob = w.kind === 'lamplighter' ? 0 : Math.sin(this.time.now / 400 + w.id) * 0.8;
      // The Lamplighter stands on the tower's balcony; the rest line the ground.
      const y = w.kind === 'lamplighter' ? FIELD.towerY - 74 : FIELD.towerY - 8;
      img.setPosition(FIELD.towerX + WATCHMEN[w.kind].slotX, y + bob).setScale(1 + (w.stars - 1) * 0.12);
    }
  }

  /** Redraw ground effects, bombs, graves and the tower shield each frame. */
  private drawWorld(state: GameState, now: number): void {
    const g = this.fxLayer;
    if (!g) return;
    g.clear();
    const flicker = 0.55 + 0.25 * Math.sin(now / 90);
    for (const z of state.zones) {
      const wall = z.kind === 'wall';
      g.fillStyle(wall ? 0xff6a2a : 0xff9a3d, wall ? flicker : 0.35 + 0.15 * Math.sin(now / 120 + z.x));
      g.fillRoundedRect(z.x, z.y, z.w, z.h, 6);
      g.fillStyle(0xffe08a, 0.5 * flicker);
      g.fillRoundedRect(z.x + 4, z.y + z.h * 0.3, Math.max(0, z.w - 8), z.h * 0.4, 4);
    }
    for (const gr of state.graves) {
      g.fillStyle(0x2a4f58, 0.8);
      g.fillEllipse(gr.x, gr.y + 8, 22, 9);
      g.lineStyle(1, 0x7fd0c4, 0.6);
      g.strokeCircle(gr.x, gr.y + 6, 6 + 2 * Math.sin(now / 150));
    }
    for (const b of state.bombs) {
      const left = Math.max(0, b.at - state.time);
      g.fillStyle(0x3a2a1a, 1);
      g.fillCircle(b.x, b.y, 8);
      g.fillStyle(left % 0.3 < 0.15 ? 0xff4d4d : 0xffe08a, 1);
      g.fillCircle(b.x + 4, b.y - 9, 2.5);
      g.lineStyle(1, 0xff8a3d, 0.35);
      g.strokeCircle(b.x, b.y, SKILL_FX.powderKeg.radius);
    }
    if (state.shield > 0) {
      g.lineStyle(2, 0x8fd0ff, 0.5 + 0.2 * Math.sin(now / 200));
      g.strokeCircle(FIELD.towerX, FIELD.towerY - 40, 62);
    }
    // Darkness: Snuffers near the tower or the boss's third phase dim the field.
    const dimmed = state.enemies.some((e) => e.kind === 'snuffer' && (e.x - FIELD.towerX) ** 2 + (e.y - FIELD.towerY) ** 2 <= SNUFFER.range ** 2) || bossPhase(state.enemies) === 3;
    if (this.dim) this.dim.setAlpha(Phaser.Math.Linear(this.dim.alpha, dimmed ? 0.35 : 0, 0.08));
    if (this.frost) this.frost.setAlpha(Phaser.Math.Linear(this.frost.alpha, state.enemies.some((e) => state.time < e.frozenUntil) ? 0.1 : 0, 0.1));
  }

  /** A ring that expands and fades (shockwaves, explosions). */
  private ring(x: number, y: number, radius: number, color: number): void {
    const ring = this.add.circle(x, y, 8, color, 0).setStrokeStyle(3, color, 0.9).setDepth(25);
    this.tweens.add({ targets: ring, radius, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
  }

  /** Visuals for skills that have no per-hit effect of their own. */
  private onSkill(id: string, x: number, y: number): void {
    switch (id) {
      case 'stillfrost':
        this.frost?.setAlpha(0.35);
        break;
      case 'dawnbreak': {
        const beam = this.add.rectangle(FIELD.towerX, FIELD.towerY - 80, 14, FIELD.height, 0xfff0c2, 0.85).setOrigin(0.5, 1).setDepth(26);
        this.tweens.add({ targets: beam, scaleX: 40, alpha: 0, duration: 500, onComplete: () => beam.destroy() });
        if (!this.reducedMotion) this.cameras.main.flash(200, 255, 240, 190);
        break;
      }
      case 'powderKeg':
        this.ring(x, y, 20, 0xffe08a);
        break;
      case 'secondWind':
        this.ring(FIELD.towerX, FIELD.towerY - 72, 90, 0xffc766);
        break;
      default:
        break;
    }
  }
}
