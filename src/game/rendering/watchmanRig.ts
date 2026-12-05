import Phaser from 'phaser';
import type { WatchmanKind } from '@/types/game';
import type { GameState } from '@/types/game';
import { flameStyle } from './upgradeVisuals';
import { ARMOR_TIERS, MUZZLE_LOCAL, SHOULDER, UNIT_H, UNIT_SCALE, UNIT_W, WEAPON_PIVOT_X, WEAPON_W } from './watchmenArt';

/** Logical grid units to screen pixels (the baked texture is shown at 1.15x its logical size). */
const PX = UNIT_SCALE * 3;

/** Weapons that point at their target; the others keep a fixed pose and play a role motion instead. */
const AIMS: ReadonlySet<WatchmanKind> = new Set<WatchmanKind>(['lamplighter', 'mothHunter', 'tinker']);

/** Smallest horizontal distance (px) before a soldier turns to the other side. */
const TURN_DEAD_ZONE = 10;

/**
 * One soldier on the field: a body sprite plus a separate weapon arm that rotates toward its
 * target, kicks back when it fires and plays its role's own motion (bell swing, flask toss,
 * candle raise). Rendering only; the engine decides when and what is shot.
 */
export class WatchmanRig {
  readonly body: Phaser.GameObjects.Image;
  readonly weapon: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Ellipse;
  /** Current aim angle (radians, mirrored so it is always relative to the facing side). */
  private angle = 0.45;
  /** +1 faces right, -1 faces left. */
  private dir = 1;
  /** Shot recoil, 1 right after firing and decaying to 0. */
  private kick = 0;
  /** Role motion: toss wind-up (tinker), swing (bell) or raise (candles), all decaying to 0. */
  private motion = 0;
  /** Last target the soldier fired at, kept briefly so the weapon stays on it between shots. */
  private lock: { x: number; y: number; until: number } | null = null;
  private readonly phase: number;
  /** Ironwork armor drawn over the body, swapped by tier. */
  private readonly armor: Phaser.GameObjects.Image;
  /** Ember glow at the muzzle that grows with the Flame upgrade. */
  private readonly ember: Phaser.GameObjects.Image;
  private readonly breath: Phaser.Tweens.Tween;
  private levels: GameState['upgrades'] | null = null;
  private tier = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly id: number,
    readonly kind: WatchmanKind,
    readonly x: number,
    readonly y: number,
  ) {
    this.phase = id * 1.7;
    const depth = 4 + y / 1000;
    this.shadow = scene.add.ellipse(x, y - 1, 30, 7, 0x000000, 0.4).setDepth(3.9);
    this.body = scene.add.image(x, y, `watchman-${kind}`).setOrigin(0.5, 1).setScale(UNIT_SCALE).setDepth(depth).setLighting(true);
    this.weapon = scene.add
      .image(x, y, `weapon-${kind}`)
      .setOrigin(WEAPON_PIVOT_X / WEAPON_W, 0.5)
      .setScale(UNIT_SCALE)
      .setDepth(depth + 0.01)
      .setLighting(true);
    // Breathing: a slow, tiny stretch so idle soldiers are never frozen.
    this.breath = scene.tweens.add({ targets: this.body, scaleY: { from: UNIT_SCALE, to: UNIT_SCALE * 1.03 }, duration: 1300 + id * 90, yoyo: true, repeat: -1, ease: 'sine.inout' });
    this.armor = scene.add.image(x, y, 'armor-1').setOrigin(0.5, 1).setScale(UNIT_SCALE).setDepth(depth + 0.005).setLighting(true).setVisible(false);
    this.ember = scene.add.image(x, y, 'softGlow').setBlendMode(Phaser.BlendModes.ADD).setDepth(depth + 0.02).setVisible(false);
    this.apply(0);
  }

  /** Every display object of this soldier, for effects that act on all of them. */
  parts(): Phaser.GameObjects.Components.Tint[] {
    return [this.body, this.weapon];
  }

  /**
   * Show the upgrades on the soldier: Flame lights an ember at the muzzle, Tempo quickens every
   * motion and leaves after-images, Ironwork adds armor. Cheap to call every frame.
   */
  setUpgrades(upgrades: GameState['upgrades']): void {
    const prev = this.levels;
    this.levels = upgrades;
    if (prev && prev.flame === upgrades.flame && prev.tempo === upgrades.tempo && prev.ironwork === upgrades.ironwork) return;
    const style = flameStyle(upgrades.flame);
    this.ember.setTint(style.tint).setVisible(upgrades.flame > 0);
    this.breath.timeScale = 1 + Math.min(2, upgrades.tempo * 0.1);
    const tier = upgrades.ironwork >= 6 ? 3 : upgrades.ironwork >= 3 ? 2 : upgrades.ironwork >= 1 ? 1 : 0;
    if (tier !== this.tier) {
      this.tier = Math.min(ARMOR_TIERS, tier);
      this.armor.setVisible(tier > 0);
      if (tier > 0) this.armor.setTexture(`armor-${this.tier}`);
    }
    if (prev) {
      const color = upgrades.flame > prev.flame ? style.tint : upgrades.tempo > prev.tempo ? 0xcfe8ff : 0xdfe6ff;
      const glow = this.scene.add.image(this.body.x, this.body.y - 24, 'softGlow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(12).setScale(0.4).setAlpha(0.9);
      this.scene.tweens.add({ targets: glow, scale: 1.6, alpha: 0, duration: 420, ease: 'quad.out', onComplete: () => glow.destroy() });
    }
  }

  /** Called when the soldier shoots at (tx, ty): snap the barrel onto the target and kick back. */
  fire(tx: number, ty: number, now: number): void {
    this.lock = { x: tx, y: ty, until: now + 900 };
    if (AIMS.has(this.kind)) {
      this.face(tx);
      this.angle = this.angleTo(tx, ty);
    }
    this.kick = 1;
    if (this.kind === 'tinker') this.motion = 1; // wind-up and toss
    this.apply(now);
    this.afterImages();
  }

  /** How much faster everything moves at the current Tempo level. */
  private speed(): number {
    return 1 + Math.min(1.5, (this.levels?.tempo ?? 0) * 0.08);
  }

  /** Tempo leaves pale after-images of the weapon streaking back along the shot. */
  private afterImages(): void {
    const count = Math.min(3, Math.floor((this.levels?.tempo ?? 0) / 3));
    for (let i = 1; i <= count; i++) {
      const ghost = this.scene.add
        .image(this.weapon.x, this.weapon.y, `weapon-${this.kind}`)
        .setOrigin(WEAPON_PIVOT_X / WEAPON_W, 0.5)
        .setScale(this.weapon.scaleX, this.weapon.scaleY)
        .setRotation(this.weapon.rotation)
        .setTint(0x9fd8ff)
        .setAlpha(0.5 - i * 0.1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(this.weapon.depth - 0.001);
      const back = i * 7 * this.dir;
      this.scene.tweens.add({
        targets: ghost,
        x: ghost.x - Math.cos(this.weapon.rotation) * back,
        y: ghost.y - Math.sin(this.weapon.rotation) * back,
        alpha: 0,
        duration: 170 + i * 40,
        onComplete: () => ghost.destroy(),
      });
    }
  }

  /** The bell swings when a shockwave rings out. */
  swing(): void {
    this.motion = 1;
  }

  /** The candles lift when the tower is being mended. */
  raise(): void {
    this.motion = 1;
  }

  /** Where the shot leaves the weapon right now, in world pixels. */
  tip(): { x: number; y: number } {
    const [tx, ty] = MUZZLE_LOCAL[this.kind];
    const lx = tx * PX * this.dir;
    const ly = ty * PX;
    const r = this.weapon.rotation;
    return { x: this.weapon.x + Math.cos(r) * lx - Math.sin(r) * ly, y: this.weapon.y + Math.sin(r) * lx + Math.cos(r) * ly };
  }

  /** Per frame: ease toward the current target (or a resting pose) and decay the one-shot motions. */
  update(now: number, dtMs: number, target: { x: number; y: number } | null): void {
    const dt = Math.min(0.05, dtMs / 1000);
    const live = this.lock && this.lock.until > now ? this.lock : target;
    if (AIMS.has(this.kind)) {
      let want = 0.5 + Math.sin(now / 900 + this.phase) * 0.04; // ready pose: lowered, gently swaying
      if (live) {
        this.face(live.x);
        want = this.angleTo(live.x, live.y);
      }
      this.angle += (want - this.angle) * Math.min(1, dt * 10 * this.speed());
    }
    this.kick *= Math.exp(-dt * 13 * this.speed());
    this.motion *= Math.exp(-dt * (this.kind === 'bellringer' ? 4.5 : 7) * this.speed());
    this.apply(now);
  }

  /** Free the sprites. */
  destroy(): void {
    this.body.destroy();
    this.weapon.destroy();
    this.shadow.destroy();
    this.armor.destroy();
    this.ember.destroy();
  }

  /** Turn to the side the target is on, with a dead zone so a target overhead does not flip-flop. */
  private face(tx: number): void {
    const dx = tx - this.pivotWorld(this.dir).x;
    if (Math.abs(dx) > TURN_DEAD_ZONE) this.dir = dx > 0 ? 1 : -1;
  }

  /** Angle from the shoulder to a world point, relative to the facing side (up is negative). */
  private angleTo(tx: number, ty: number): number {
    const p = this.pivotWorld(this.dir);
    const a = Math.atan2(ty - p.y, Math.abs(tx - p.x));
    return Phaser.Math.Clamp(a, -1.1, 1.1);
  }

  /** The shoulder in world pixels for a facing side (the body's feet are at its origin). */
  private pivotWorld(dir: number): { x: number; y: number } {
    const lx = dir > 0 ? SHOULDER.x : UNIT_W - SHOULDER.x;
    return { x: this.body.x + (lx - UNIT_W / 2) * PX, y: this.body.y + (SHOULDER.y - UNIT_H) * this.body.scaleY * 3 };
  }

  /** Place and rotate the weapon arm from the current aim, recoil and role motion. */
  private apply(now: number): void {
    let a = this.angle;
    let kickBack = this.kick * 3.2;
    let lift = 0;
    switch (this.kind) {
      case 'tinker':
        a += -this.motion * 0.7; // arm cocks back, then tosses forward
        break;
      case 'bellringer':
        a = Math.sin(now / 38) * 0.75 * this.motion + 0.1;
        kickBack = 0;
        break;
      case 'chandler':
        a = -0.35 * this.motion + Math.sin(now / 700 + this.phase) * 0.06;
        lift = -this.motion * 2;
        kickBack = 0;
        break;
      default:
        a += -this.kick * 0.14; // muzzle climbs on the shot
    }
    const p = this.pivotWorld(this.dir);
    const rot = this.dir * a;
    // Recoil pushes the weapon back along its own axis.
    this.weapon.setPosition(p.x - Math.cos(rot) * kickBack * this.dir, p.y - Math.sin(rot) * kickBack * this.dir + lift);
    this.weapon.setRotation(rot).setScale(UNIT_SCALE * this.dir, UNIT_SCALE);
    this.weapon.setAlpha(this.body.alpha);
    // The torso leans a touch into the shot.
    this.body.setAngle(-this.dir * this.kick * 1.6);
    this.armor.setPosition(this.body.x, this.body.y).setScale(this.body.scaleX, this.body.scaleY).setAngle(this.body.angle).setAlpha(this.body.alpha);
    if (this.ember.visible) {
      const tip = this.tip();
      this.ember.setPosition(tip.x, tip.y).setScale(0.18 + Math.min(0.45, (this.levels?.flame ?? 0) * 0.035) + this.kick * 0.25).setAlpha((0.45 + 0.15 * Math.sin(now / 130 + this.phase)) * this.body.alpha);
    }
  }
}
