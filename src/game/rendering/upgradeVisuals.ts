import Phaser from 'phaser';
import { FIELD } from '@/data/balance';
import type { GameState, WatchmanKind } from '@/types/game';
import { IRONWORK_TIERS } from './art';

/** Beam look for a Flame level: thicker and hotter as the lantern burns brighter. */
export function flameStyle(level: number): { width: number; tint: number; sparks: number } {
  const tints = [0xffd27a, 0xffa23d, 0xfff0c2, 0xa8dcff];
  return {
    width: Math.min(9, 2.5 + level * 0.55),
    tint: tints[Math.min(tints.length - 1, Math.floor(level / 3))] ?? 0xffd27a,
    sparks: 3 + Math.floor(level / 2),
  };
}

const ROLE_TINT: Record<WatchmanKind, number> = { lamplighter: 0xffc766, bellringer: 0xd8b4fe, mothHunter: 0x8fd0ff, tinker: 0xff8a5c, chandler: 0x8ff0a4 };
const LANTERN = { x: FIELD.towerX, y: FIELD.towerY - 72 } as const;

interface Details {
  pips: Phaser.GameObjects.Text;
  plume?: Phaser.GameObjects.Image;
  aura?: Phaser.GameObjects.Image;
  stars: number;
}

/**
 * Makes upgrades visible on the battlefield, reading only state:
 * Flame grows the lantern fire and beams, Tempo adds orbiting wisps,
 * Ironwork builds the tower in tiers, and stars dress up each watchman.
 */
export class UpgradeVisuals {
  private readonly scene: Phaser.Scene;
  private readonly tiers: Phaser.GameObjects.Image[] = [];
  private readonly tierExtras = new Map<number, Phaser.GameObjects.GameObject[]>();
  private readonly wisps: { image: Phaser.GameObjects.Image; trail: Phaser.GameObjects.Particles.ParticleEmitter; tween: Phaser.Tweens.Tween }[] = [];
  private readonly details = new Map<number, Details>();
  private flame: Phaser.GameObjects.Image;
  private flameFire: Phaser.GameObjects.Particles.ParticleEmitter;
  private flameLevel = -1;
  private tempoWisps = -1;
  private ironLevel = 0;
  private primed = false;
  private style = flameStyle(0);

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.flame = scene.add.image(LANTERN.x, LANTERN.y + 2, 'flame').setDepth(8.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8);
    scene.tweens.add({ targets: this.flame, angle: { from: -4, to: 4 }, alpha: { from: 0.65, to: 0.95 }, duration: 240, yoyo: true, repeat: -1, ease: 'sine.inout' });
    this.flameFire = scene.add
      .particles(LANTERN.x, LANTERN.y - 12, 'spark', {
        lifespan: { min: 400, max: 900 },
        speedY: { min: -50, max: -20 },
        speedX: { min: -10, max: 10 },
        scale: { start: 0.9, end: 0 },
        alpha: { start: 0.9, end: 0 },
        color: [0xfff0c2, 0xffb347, 0xff6a2a],
        frequency: 120,
        blendMode: 'ADD',
      })
      .setDepth(9);
  }

  /** Beam appearance for the current Flame level. */
  beamStyle(): { width: number; tint: number; sparks: number } {
    return this.style;
  }

  /** Apply the state: rebuilds only the parts whose upgrade level changed. */
  update(state: GameState, watchmen: ReadonlyMap<number, Phaser.GameObjects.Image>): void {
    this.applyFlame(state.upgrades.flame);
    this.applyTempo(state.upgrades.tempo);
    this.applyIronwork(state.upgrades.ironwork);
    this.applyWatchmen(state, watchmen);
    this.primed = true;
  }

  // ------------------------------------------------------------------ flame
  private applyFlame(level: number): void {
    if (level === this.flameLevel) return;
    const grew = this.primed && level > this.flameLevel;
    this.flameLevel = level;
    this.style = flameStyle(level);
    this.flame.setScale(0.8 + Math.min(0.7, level * 0.05)).setTint(this.style.tint);
    this.flameFire.setFrequency(Math.max(25, 120 - level * 8));
    this.flameFire.setParticleScale(0.9 + Math.min(1, level * 0.06));
    if (grew) this.pop(LANTERN.x, LANTERN.y, this.style.tint);
  }

  // ------------------------------------------------------------------ tempo
  private applyTempo(level: number): void {
    const count = Math.min(6, Math.floor(level / 2));
    if (count === this.tempoWisps) return;
    const grew = this.primed && count > this.tempoWisps;
    this.tempoWisps = count;
    while (this.wisps.length > count) {
      const w = this.wisps.pop();
      w?.tween.remove();
      w?.trail.destroy();
      w?.image.destroy();
    }
    while (this.wisps.length < count) this.addWisp(this.wisps.length);
    // Faster tempo, faster orbit.
    const duration = Math.max(900, 3200 - level * 150);
    for (const w of this.wisps) w.tween.timeScale = 3200 / duration;
    if (grew) this.pop(LANTERN.x, LANTERN.y - 20, 0xfff0c2);
  }

  /** A wisp circles the lantern on an ellipse and leaves a particle trail. */
  private addWisp(index: number): void {
    const image = this.scene.add.image(LANTERN.x, LANTERN.y, 'spark').setDepth(10).setScale(1.3).setTint(0xfff0c2).setBlendMode(Phaser.BlendModes.ADD);
    const trail = this.scene.add
      .particles(0, 0, 'spark', { lifespan: 380, scale: { start: 0.7, end: 0 }, alpha: { start: 0.7, end: 0 }, tint: 0xffd27a, blendMode: 'ADD', frequency: 40 })
      .setDepth(9.5);
    trail.startFollow(image);
    const radiusX = 36 + (index % 3) * 9;
    const radiusY = 14 + (index % 3) * 5;
    const phase = (index / 6) * Math.PI * 2;
    const tween = this.scene.tweens.addCounter({
      from: 0,
      to: Math.PI * 2,
      duration: 3200,
      repeat: -1,
      onUpdate: (t) => {
        const a = (t.getValue() ?? 0) + phase;
        image.setPosition(LANTERN.x + Math.cos(a) * radiusX, LANTERN.y - 6 + Math.sin(a) * radiusY);
        image.setDepth(Math.sin(a) > 0 ? 10 : 7); // passes behind the lantern on the far side
      },
    });
    this.wisps.push({ image, trail, tween });
  }

  // --------------------------------------------------------------- ironwork
  private applyIronwork(level: number): void {
    const target = Math.min(IRONWORK_TIERS, level);
    while (this.ironLevel < target) {
      this.ironLevel += 1;
      this.addTier(this.ironLevel);
    }
    if (level < this.ironLevel) this.removeTiersAbove(Math.min(IRONWORK_TIERS, level)); // a fresh run after loading a lower save
    const rune = this.tiers[7];
    if (rune) rune.setAlpha(Math.min(1, 0.45 + (level - IRONWORK_TIERS) * 0.1));
  }

  private addTier(tier: number): void {
    const img = this.scene.add.image(FIELD.width / 2, FIELD.height / 2, `tier-${tier}`).setDepth(1.2 + tier * 0.01).setLighting(true);
    this.tiers[tier - 1] = img;
    const extras: Phaser.GameObjects.GameObject[] = [];
    const tx = FIELD.towerX;
    const ty = FIELD.towerY;
    if (tier === 4) {
      for (const side of [-1, 1]) {
        extras.push(
          this.scene.add
            .particles(tx + side * 48, ty - 20, 'spark', { lifespan: 600, speedY: { min: -40, max: -15 }, scale: { start: 0.9, end: 0 }, alpha: { start: 0.9, end: 0 }, color: [0xffe08a, 0xff8a3d, 0xe8421c], frequency: 50, blendMode: 'ADD' })
            .setDepth(7),
        );
        this.scene.lights.addLight(tx + side * 48, ty - 24, 90, 0xff8a3d, 1.4);
      }
    }
    if (tier === 6) {
      for (const side of [-1, 1]) {
        const flag = this.scene.add.image(tx + side * 33 + (side > 0 ? 0 : -24), ty - 104, 'banner').setOrigin(side > 0 ? 0 : 1, 0).setFlipX(side < 0).setDepth(4);
        this.scene.tweens.add({ targets: flag, angle: { from: -6, to: 6 }, duration: 900 + side * 120, yoyo: true, repeat: -1, ease: 'sine.inout' });
        extras.push(flag);
      }
    }
    if (tier === 8) {
      img.setBlendMode(Phaser.BlendModes.ADD).setLighting(false);
      this.scene.tweens.add({ targets: img, scaleX: { from: 1, to: 1.03 }, duration: 1600, yoyo: true, repeat: -1, ease: 'sine.inout' });
    }
    this.tierExtras.set(tier, extras);
    if (this.primed) {
      // Pop in: the new piece drops in with a thud of sparks and a brief light.
      img.setAlpha(0);
      this.scene.tweens.add({ targets: img, alpha: 1, duration: 350 });
      this.pop(tx, ty - 30, 0xffe9b0);
      if (!this.scene.registry.get('reducedMotion')) this.scene.cameras.main.shake(120, 0.004);
    }
  }

  private removeTiersAbove(level: number): void {
    for (let t = this.ironLevel; t > level; t--) {
      this.tiers[t - 1]?.destroy();
      delete this.tiers[t - 1];
      for (const o of this.tierExtras.get(t) ?? []) o.destroy();
      this.tierExtras.delete(t);
    }
    this.ironLevel = level;
  }

  // -------------------------------------------------------------- watchmen
  /** Stars dress up the figures: pips at once, a plume at 2, a glowing aura at 3. */
  private applyWatchmen(state: GameState, sprites: ReadonlyMap<number, Phaser.GameObjects.Image>): void {
    for (const w of state.watchmen) {
      const sprite = sprites.get(w.id);
      if (!sprite) continue;
      let d = this.details.get(w.id);
      if (!d) {
        d = { pips: this.scene.add.text(0, 0, '', { fontFamily: 'system-ui, sans-serif', fontSize: '9px', color: '#ffd27a', stroke: '#000', strokeThickness: 2 }).setOrigin(0.5).setDepth(12), stars: 0 };
        this.details.set(w.id, d);
        if (this.primed) this.pop(sprite.x, sprite.y, ROLE_TINT[w.kind]); // fresh hire
      }
      d.pips.setPosition(sprite.x, sprite.y - sprite.displayHeight - 6).setText('★'.repeat(w.stars));
      if (d.stars === w.stars) continue;
      const rose = this.primed && w.stars > d.stars;
      d.stars = w.stars;
      if (w.stars >= 2 && !d.plume) d.plume = this.scene.add.image(sprite.x, sprite.y - sprite.displayHeight + 6, 'plume').setTint(ROLE_TINT[w.kind]).setDepth(11).setOrigin(0.5, 1).setScale(1.3);
      if (w.stars >= 3 && !d.aura) {
        d.aura = this.scene.add.image(sprite.x, sprite.y - sprite.displayHeight / 2, 'softGlow').setTint(ROLE_TINT[w.kind]).setBlendMode(Phaser.BlendModes.ADD).setDepth(3.5).setScale(1.6).setAlpha(0.6);
        this.scene.tweens.add({ targets: d.aura, alpha: { from: 0.35, to: 0.8 }, scale: { from: 1.4, to: 1.9 }, duration: 1100, yoyo: true, repeat: -1, ease: 'sine.inout' });
      }
      if (rose) this.pop(sprite.x, sprite.y - 6, ROLE_TINT[w.kind]);
    }
  }

  /** A burst of sparks and a ring, used whenever something is bought. */
  pop(x: number, y: number, color: number): void {
    const ring = this.scene.add.circle(x, y, 6, color, 0).setStrokeStyle(3, color, 0.9).setDepth(25);
    this.scene.tweens.add({ targets: ring, radius: 46, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
    const burst = this.scene.add
      .particles(x, y, 'spark', { lifespan: 500, speed: { min: 40, max: 120 }, scale: { start: 0.9, end: 0 }, tint: color, blendMode: 'ADD', emitting: false })
      .setDepth(25);
    burst.explode(14);
    this.scene.time.delayedCall(700, () => burst.destroy());
  }
}
