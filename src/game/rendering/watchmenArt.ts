import Phaser from 'phaser';
import type { WatchmanKind } from '@/types/game';

type G = Phaser.GameObjects.Graphics;
type Pt = readonly [number, number];

/** Logical size of a soldier figure; the texture is baked UNIT_K times larger for crisp edges on dense screens. */
export const UNIT_W = 36;
/** Logical height of a soldier figure (feet on the bottom edge). */
export const UNIT_H = 56;
/** Supersampling factor: the baked texture is UNIT_K times the logical size and shown at 1/UNIT_K. */
export const UNIT_K = 3;

/** On-screen scale of a soldier sprite: the 3x texture shown slightly larger than logical size. */
export const UNIT_SCALE = 1.15 / UNIT_K;

/** Logical size of a weapon-arm texture; the shoulder pivot sits at (WEAPON_PIVOT_X, WEAPON_H / 2). */
export const WEAPON_W = 48;
export const WEAPON_H = 32;
export const WEAPON_PIVOT_X = 10;

/** Where the right shoulder is on the body grid when facing right (mirrored to 36 - x when facing left). */
export const SHOULDER = { x: 22.5, y: 22 } as const;

/** Where the shot leaves each weapon, in the weapon's own frame (x forward, y down, shoulder at 0,0). */
export const MUZZLE_LOCAL: Readonly<Record<WatchmanKind, Pt>> = {
  lamplighter: [25, -0.4],
  mothHunter: [38.5, 0.4],
  tinker: [22, 0],
  bellringer: [9, 10],
  chandler: [10, -14],
};

const INK = 0x0d0a16;
const SKIN = 0xe3bf94;
const LEATHER = 0x2b1f1a;
const BRASS = 0xc8a24a;
const STEEL = 0x9aa0b8;

/** Lighten (pct > 0) or darken (pct < 0) a colour. */
function tone(color: number, pct: number): number {
  const c = Phaser.Display.Color.ValueToColor(color);
  return (pct >= 0 ? c.lighten(pct) : c.darken(-pct)).color;
}

/** Filled polygon, optionally with an ink outline. */
function poly(g: G, pts: readonly Pt[], fill: number, alpha = 1, outline = 0): void {
  const points = pts.map(([x, y]) => new Phaser.Math.Vector2(x, y));
  g.fillStyle(fill, alpha);
  g.fillPoints(points, true);
  if (outline > 0) {
    g.lineStyle(outline, INK, 1);
    g.strokePoints(points, true);
  }
}

/** A rounded, inked blob with a darker lower-right half and a bright highlight, so it reads as a solid object. */
function orb(g: G, x: number, y: number, r: number, base: number, ink = true): void {
  if (ink) {
    g.fillStyle(INK, 1);
    g.fillCircle(x, y, r + 0.9);
  }
  g.fillStyle(tone(base, -30), 1);
  g.fillCircle(x, y, r);
  g.fillStyle(base, 1);
  g.fillCircle(x - r * 0.12, y - r * 0.14, r * 0.82);
  g.fillStyle(tone(base, 45), 0.75);
  g.fillCircle(x - r * 0.36, y - r * 0.4, r * 0.34);
}

/** A tiny three-tone rounded bar (planks, handles, barrels) lit from the upper left. */
function bar(g: G, x: number, y: number, w: number, h: number, base: number): void {
  g.fillStyle(INK, 1);
  g.fillRect(x - 0.8, y - 0.8, w + 1.6, h + 1.6);
  g.fillStyle(tone(base, -28), 1);
  g.fillRect(x, y, w, h);
  g.fillStyle(base, 1);
  g.fillRect(x, y, w * 0.62, h);
  g.fillStyle(tone(base, 40), 0.8);
  g.fillRect(x, y, Math.max(0.5, w * 0.16), h);
}

/** Coat, scarf, belt, boots and head shared by every watchman; the gear differs per role. */
function drawBody(g: G, cloak: number, accent: number): void {
  const dark = tone(cloak, -35);
  const light = tone(cloak, 40);
  // Ground shadow.
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(18, 54.4, 22, 3.4);
  // Boots with a lit toe.
  for (const x of [10, 19.5]) {
    g.fillStyle(INK, 1);
    g.fillRoundedRect(x - 0.8, 47.2, 7.6, 7.4, 2);
    g.fillStyle(0x1f1722, 1);
    g.fillRoundedRect(x, 48, 6, 6, 1.6);
    g.fillStyle(0x4a3a52, 0.9);
    g.fillRect(x + 0.8, 52.4, 3.6, 0.9);
  }
  // Coat: dark silhouette, base fill, shadow side, rim light, folds.
  const coat: Pt[] = [[12, 18], [24, 18], [30.5, 50], [5.5, 50]];
  poly(g, coat, cloak, 1, 1.8);
  poly(g, [[12, 18], [18, 18], [17.2, 50], [5.5, 50]], dark, 0.75);
  poly(g, [[22.6, 18], [24, 18], [30.5, 50], [28.6, 50]], light, 0.7);
  g.lineStyle(0.9, dark, 0.8);
  for (const [x0, x1] of [[16.5, 13.5], [18.5, 18.8], [20.5, 24.5]] as const) g.lineBetween(x0, 30, x1, 50);
  g.lineStyle(0.7, light, 0.35);
  g.lineBetween(21.5, 22, 25.5, 49);
  // Hem trim and stitched edge.
  poly(g, [[5.9, 47], [30.1, 47], [30.5, 49.2], [5.5, 49.2]], accent, 0.75);
  g.lineStyle(0.6, INK, 0.6);
  g.lineBetween(6, 47, 30, 47);
  // Chest strap, belt and buckle.
  g.lineStyle(2.4, INK, 1);
  g.lineBetween(12.5, 20, 24, 34);
  g.lineStyle(1.6, LEATHER, 1);
  g.lineBetween(12.5, 20, 24, 34);
  g.fillStyle(INK, 1);
  g.fillRect(10.2, 33, 15.6, 3.6);
  g.fillStyle(LEATHER, 1);
  g.fillRect(10.8, 33.6, 14.4, 2.4);
  g.fillStyle(BRASS, 1);
  g.fillRect(16.2, 33.2, 3.6, 3.2);
  g.fillStyle(0x2b1f1a, 1);
  g.fillRect(17.2, 34.1, 1.6, 1.4);
  g.fillStyle(0xfff0c2, 0.8);
  g.fillRect(16.4, 33.3, 1.2, 0.8);
  // Scarf and its tail.
  poly(g, [[22, 20], [26.5, 21.5], [27.5, 34], [24.2, 31.5]], tone(accent, -25), 1, 1.2);
  poly(g, [[22.6, 20.6], [25.4, 21.8], [25.8, 30], [24, 28.6]], accent, 0.95);
  g.fillStyle(INK, 1);
  g.fillEllipse(18, 19.6, 15.4, 6);
  g.fillStyle(tone(accent, -30), 1);
  g.fillEllipse(18, 19.8, 14, 4.8);
  g.fillStyle(accent, 1);
  g.fillEllipse(17.2, 19.2, 11.6, 3.4);
  g.fillStyle(0xffffff, 0.3);
  g.fillEllipse(14.8, 18.6, 5, 1.1);
  // Off-hand arm (left): sleeve and glove.
  poly(g, [[11.4, 21], [7.4, 31.5], [10.4, 33.2], [13.6, 24.5]], tone(cloak, -12), 1, 1.4);
  orb(g, 9.2, 34, 2.2, 0x3a2e34);
  // Neck, head, ears.
  g.fillStyle(tone(SKIN, -40), 1);
  g.fillRect(15.6, 16, 4.8, 3.6);
  g.fillStyle(INK, 1);
  g.fillCircle(18, 11.4, 7.1);
  g.fillStyle(tone(SKIN, -22), 1);
  g.fillCircle(18, 11.4, 6.2);
  g.fillStyle(SKIN, 1);
  g.fillCircle(17.2, 10.9, 5.3);
  g.fillStyle(tone(SKIN, 25), 0.55);
  g.fillCircle(15.8, 9.4, 2.4);
  // Face: brows, eyes with a glint, nose shadow, mouth, cheek.
  g.lineStyle(0.9, 0x3a2a22, 1);
  g.lineBetween(13.6, 8.6, 16.4, 9);
  g.lineBetween(19.4, 9, 22, 8.5);
  for (const x of [15, 20.4]) {
    g.fillStyle(0xfff6e8, 1);
    g.fillEllipse(x, 11, 2.7, 2);
    g.fillStyle(0x1a1626, 1);
    g.fillCircle(x + 0.3, 11, 0.95);
    g.fillStyle(0xffffff, 0.9);
    g.fillRect(x + 0.1, 10.5, 0.5, 0.5);
  }
  g.fillStyle(tone(SKIN, -35), 0.8);
  g.fillTriangle(17.4, 11.6, 19.2, 14, 16.4, 14);
  g.lineStyle(0.8, 0x7a4a3a, 1);
  g.lineBetween(16.2, 15.6, 19, 15.6);
  g.fillStyle(0xe58a7a, 0.28);
  g.fillCircle(13.8, 13.4, 1.4);
}

/**
 * Soldier body (no weapon arm) drawn on a 36x56 logical grid (feet on the bottom edge), shaded
 * from the upper left with ink outlines, one silhouette and palette per role.
 * Phaser's Graphics scales the whole drawing so the baked texture stays sharp.
 */
export function drawWatchmanBody(g: G, kind: WatchmanKind): void {
  g.scaleCanvas(UNIT_K, UNIT_K);
  const accent = { lamplighter: 0xffc766, bellringer: 0xd8b4fe, mothHunter: 0x8fd0ff, tinker: 0xff8a5c, chandler: 0x8ff0a4 }[kind];
  const cloak = { lamplighter: 0x4a3a62, bellringer: 0x5a4682, mothHunter: 0x3a5068, tinker: 0x6a4636, chandler: 0xd2cee4 }[kind];
  drawBody(g, cloak, accent);
  switch (kind) {
    case 'lamplighter': {
      // Flat cap with a brim and band.
      g.fillStyle(INK, 1);
      g.fillEllipse(18, 6.4, 17, 6.4);
      g.fillStyle(tone(cloak, -30), 1);
      g.fillEllipse(18, 6.4, 15.4, 5);
      g.fillStyle(cloak, 1);
      g.fillEllipse(17, 5.4, 12, 3.8);
      g.fillStyle(accent, 0.9);
      g.fillRect(11.6, 7.2, 12.8, 1.2);
      break;
    }
    case 'bellringer': {
      // Deep hood framing the face.
      poly(g, [[18, -1], [8.4, 13], [10.4, 20], [25.6, 20], [27.6, 13]], tone(cloak, -22), 1, 1.8);
      g.fillStyle(SKIN, 1);
      g.fillCircle(17.6, 11.6, 5.2);
      g.fillStyle(tone(SKIN, 25), 0.5);
      g.fillCircle(16, 10, 2.2);
      poly(g, [[18, 0.4], [10.2, 12], [13, 12.4], [18, 4.4], [23, 12.4], [25.8, 12]], cloak, 1);
      g.fillStyle(0x1a1626, 1);
      g.fillCircle(15.2, 11.2, 0.95);
      g.fillCircle(20.2, 11.2, 0.95);
      g.fillStyle(0xffffff, 0.9);
      g.fillRect(15, 10.7, 0.5, 0.5);
      g.fillRect(20, 10.7, 0.5, 0.5);
      g.lineStyle(0.9, accent, 0.9);
      g.lineBetween(10.4, 12.4, 13, 12.4);
      g.lineBetween(23, 12.4, 25.8, 12);
      break;
    }
    case 'mothHunter': {
      // Wide-brim hat with a band, and glowing goggles.
      g.fillStyle(INK, 1);
      g.fillEllipse(18, 6.6, 24, 6.6);
      g.fillRoundedRect(11.2, -0.8, 13.6, 8.6, 3.4);
      g.fillStyle(0x24324a, 1);
      g.fillEllipse(18, 6.6, 22.4, 5.2);
      g.fillRoundedRect(12, -0.2, 12, 7.6, 3);
      g.fillStyle(0x3a4c68, 1);
      g.fillRoundedRect(12, -0.2, 6.6, 6.8, 3);
      g.fillStyle(accent, 0.9);
      g.fillRect(12, 4.8, 12, 1.4);
      g.fillStyle(INK, 1);
      g.fillRect(12.6, 9.4, 10.8, 3.4);
      for (const x of [15, 20.4]) {
        g.fillStyle(accent, 0.25);
        g.fillCircle(x, 11, 3.6);
        g.fillStyle(INK, 1);
        g.fillCircle(x, 11, 2.5);
        g.fillStyle(tone(accent, -10), 1);
        g.fillCircle(x, 11, 1.9);
        g.fillStyle(0xffffff, 0.85);
        g.fillCircle(x - 0.6, 10.4, 0.6);
      }
      // Bandolier of cartridges across the chest.
      g.fillStyle(0xd8b05a, 1);
      for (let i = 0; i < 4; i++) g.fillRect(14.4 + i * 2.6, 23.4 + i * 3.1, 1.3, 2.2);
      break;
    }
    case 'tinker': {
      // Cap with goggles pushed up.
      g.fillStyle(INK, 1);
      g.fillRoundedRect(10.4, 1.6, 15.2, 7, 3.4);
      g.fillStyle(0x3a2a22, 1);
      g.fillRoundedRect(11.2, 2.4, 13.6, 5.4, 2.8);
      g.fillStyle(0x5a4034, 1);
      g.fillRoundedRect(11.2, 2.4, 7, 4.2, 2.4);
      g.fillStyle(LEATHER, 1);
      g.fillRect(10.4, 7, 15.2, 1.2);
      for (const x of [14.4, 21]) {
        g.fillStyle(INK, 1);
        g.fillCircle(x, 5.2, 2.7);
        g.fillStyle(BRASS, 1);
        g.fillCircle(x, 5.2, 2.1);
        g.fillStyle(accent, 1);
        g.fillCircle(x, 5.2, 1.3);
        g.fillStyle(0xffffff, 0.8);
        g.fillCircle(x - 0.4, 4.7, 0.45);
      }
      // Soot smudge.
      g.fillStyle(0x1a1626, 0.35);
      g.fillCircle(21.6, 14, 1.3);
      // Backpack of glass flasks on the far side.
      g.fillStyle(INK, 1);
      g.fillRoundedRect(1.8, 20, 9, 15, 2.4);
      g.fillStyle(0x4a3424, 1);
      g.fillRoundedRect(2.6, 20.8, 7.4, 13.4, 2);
      for (const [fx, fy, col] of [[4.8, 25, 0x6ad89a], [8, 27.6, 0xffc766], [5.4, 30.6, 0xff6a5c]] as const) {
        g.fillStyle(INK, 1);
        g.fillCircle(fx, fy, 2.6);
        g.fillStyle(0xdff6ff, 0.35);
        g.fillCircle(fx, fy, 2.1);
        g.fillStyle(col, 0.95);
        g.fillCircle(fx, fy + 0.5, 1.7);
        g.fillStyle(0xffffff, 0.85);
        g.fillCircle(fx - 0.7, fy - 0.7, 0.5);
        g.fillStyle(0x8a6a48, 1);
        g.fillRect(fx - 0.7, fy - 3.6, 1.4, 1.2);
      }
      break;
    }
    case 'chandler': {
      // Candle crown with live flames and a soft halo.
      g.fillStyle(accent, 0.16);
      g.fillCircle(18, 3, 11);
      for (const x of [12.6, 18, 23.4]) {
        g.fillStyle(INK, 1);
        g.fillRect(x - 1.5, 1.4, 3, 6);
        g.fillStyle(0xf4f0fa, 1);
        g.fillRect(x - 0.9, 2, 1.8, 5);
        g.fillStyle(0xcfc8e0, 1);
        g.fillRect(x + 0.1, 2, 0.8, 5);
        g.fillStyle(accent, 0.9);
        g.fillEllipse(x, 0.2, 2.6, 3.6);
        g.fillStyle(0xffffff, 1);
        g.fillEllipse(x, 0.6, 1.1, 2);
      }
      // Gold-trimmed apron panel.
      poly(g, [[14, 36], [22, 36], [23.6, 47], [12.4, 47]], 0xf4f0fa, 0.9, 1);
      g.lineStyle(0.8, BRASS, 1);
      g.lineBetween(13.2, 41, 22.8, 41);
      break;
    }
  }
}

/** Sleeve from the shoulder (0, 0) to a hand at (hx, hy), in the weapon's local frame. */
function arm(g: G, cloak: number, hx: number, hy: number): void {
  poly(g, [[-1.5, -2.8], [hx, hy - 2.1], [hx, hy + 2.1], [-1.5, 2.8]], tone(cloak, -6), 1, 1.4);
  poly(g, [[-1.5, -2.8], [hx, hy - 2.1], [hx, hy - 1], [-1.5, -1.6]], tone(cloak, 40), 0.7);
}

/**
 * The weapon arm of a soldier, drawn pointing right with the shoulder at the pivot. The scene
 * rotates it toward the target, kicks it back on every shot and plays the role's own motion.
 */
export function drawWeaponArm(g: G, kind: WatchmanKind): void {
  g.scaleCanvas(UNIT_K, UNIT_K);
  g.translateCanvas(WEAPON_PIVOT_X, WEAPON_H / 2);
  const accent = { lamplighter: 0xffc766, bellringer: 0xd8b4fe, mothHunter: 0x8fd0ff, tinker: 0xff8a5c, chandler: 0x8ff0a4 }[kind];
  const cloak = { lamplighter: 0x4a3a62, bellringer: 0x5a4682, mothHunter: 0x3a5068, tinker: 0x6a4636, chandler: 0xd2cee4 }[kind];
  const WOOD = 0x6a4a30;
  switch (kind) {
    case 'lamplighter': {
      // Brass lamp-gun: stock, barrel, muzzle ring and a lit lantern riding on top.
      poly(g, [[-3, -1.2], [7, -2.2], [7, 2.6], [-2, 5.4]], WOOD, 1, 1.2);
      arm(g, cloak, 8, 2);
      bar(g, 5, -2.2, 19, 3.8, BRASS);
      bar(g, 22.6, -3, 2.4, 5.4, tone(BRASS, -22));
      g.fillStyle(accent, 0.25);
      g.fillCircle(14, -7.4, 7);
      g.fillStyle(INK, 1);
      g.fillRoundedRect(10.6, -11.6, 6.8, 8.8, 1.4);
      g.fillStyle(tone(accent, -20), 1);
      g.fillRoundedRect(11.4, -10.6, 5.2, 6.8, 1);
      g.fillStyle(0xfff0c2, 1);
      g.fillRoundedRect(12.4, -9.6, 3.2, 4.6, 1.2);
      g.fillStyle(0xffffff, 0.9);
      g.fillRect(12.9, -9, 1, 1.8);
      orb(g, 8, 1.8, 2.1, 0x3a2e34);
      break;
    }
    case 'mothHunter': {
      // Long rifle: wooden stock, steel barrel, scope with a glowing lens.
      poly(g, [[-5, 0.4], [10, -0.6], [10, 3.4], [-4, 4.6]], WOOD, 1, 1.2);
      arm(g, cloak, 11, 2.6);
      g.lineStyle(3.4, INK, 1);
      g.lineBetween(9, 0.8, 38.6, 0.8);
      g.lineStyle(2, STEEL, 1);
      g.lineBetween(9, 0.8, 38.6, 0.8);
      g.lineStyle(0.6, 0xffffff, 0.8);
      g.lineBetween(9, 0.2, 38.6, 0.2);
      g.fillStyle(INK, 1);
      g.fillRoundedRect(14, -5.4, 11, 4, 1.4);
      g.fillStyle(0x3a4c68, 1);
      g.fillRoundedRect(14.7, -4.8, 9.6, 2.8, 1);
      g.fillStyle(accent, 1);
      g.fillCircle(25.2, -3.4, 1.2);
      orb(g, 12, 2.8, 2.1, 0x3a2e34);
      break;
    }
    case 'tinker': {
      // Brass flask launcher with a glass flask of oil loaded in its mouth.
      arm(g, cloak, 8, 3.4);
      bar(g, 3, -3.4, 15, 6.8, BRASS);
      bar(g, 9.6, -4, 1.8, 8, tone(BRASS, -25));
      bar(g, 15.4, -4, 1.8, 8, tone(BRASS, -25));
      g.fillStyle(INK, 1);
      g.fillCircle(21, 0, 3.9);
      g.fillStyle(0xdff6ff, 0.4);
      g.fillCircle(21, 0, 3.2);
      g.fillStyle(accent, 0.95);
      g.fillCircle(21, 0.7, 2.4);
      g.fillStyle(0xffffff, 0.85);
      g.fillCircle(19.8, -1, 0.8);
      orb(g, 8, 3.6, 2.1, 0x3a2e34);
      break;
    }
    case 'bellringer': {
      // Brass handbell held out and swung; it hangs from the hand.
      arm(g, cloak, 9, -1);
      g.fillStyle(INK, 1);
      g.fillRect(8, -2.6, 2, 5.2);
      poly(g, [[9, 2], [4.6, 11.4], [13.4, 11.4]], BRASS, 1, 1.5);
      poly(g, [[9, 2.4], [5.2, 10.8], [9, 10.8]], tone(BRASS, -28), 0.8);
      poly(g, [[8.2, 3.6], [6.2, 9.4], [7.2, 9.4]], 0xfff0c2, 0.8);
      g.fillStyle(INK, 1);
      g.fillRect(3.8, 11, 10.4, 2.2);
      g.fillStyle(tone(BRASS, 25), 1);
      g.fillRect(4.2, 11.4, 9.6, 1.2);
      orb(g, 9, 14.8, 1.7, 0x6a5a3a);
      orb(g, 9, -1.4, 2.1, 0x3a2e34);
      break;
    }
    case 'chandler': {
      // A bundle of lit candles held up in a raised hand.
      arm(g, cloak, 8, -3);
      for (const [x, h] of [[6.6, 8.4], [9, 10.4], [11.4, 7.8]] as const) {
        g.fillStyle(INK, 1);
        g.fillRect(x - 1.5, -3 - h, 3, h);
        g.fillStyle(0xf4f0fa, 1);
        g.fillRect(x - 0.9, -2.4 - h, 1.8, h - 1);
        g.fillStyle(0xcfc8e0, 1);
        g.fillRect(x + 0.1, -2.4 - h, 0.8, h - 1);
        g.fillStyle(accent, 0.95);
        g.fillEllipse(x, -3.8 - h, 2.4, 3.4);
        g.fillStyle(0xffffff, 1);
        g.fillEllipse(x, -3.4 - h, 1, 1.8);
      }
      orb(g, 9, -2.6, 2.1, 0x3a2e34);
      break;
    }
  }
}

/** Pieces of armor a watchman wears per Ironwork tier (1 pauldrons, 2 breastplate and gorget, 3 gilded trim). */
export const ARMOR_TIERS = 3;

/**
 * Steel armor drawn over the body on the same 36x56 grid, cumulative: tier N includes every tier
 * below it, so the scene just swaps textures when Ironwork grows.
 */
export function drawArmor(g: G, tier: number): void {
  g.scaleCanvas(UNIT_K, UNIT_K);
  const trim = tier >= 3 ? BRASS : 0x5a6074;
  // Tier 1: rounded pauldrons on both shoulders.
  for (const [cx, flip] of [[10.6, -1], [25.4, 1]] as const) {
    const pts: Pt[] = [[cx - 4.6 * flip, 20.6], [cx - 1 * flip, 18.6], [cx + 4.2 * flip, 20.8], [cx + 4.6 * flip, 24.6], [cx - 3.4 * flip, 25]];
    poly(g, pts, tone(STEEL, -30), 1, 1.5);
    poly(g, [pts[0] as Pt, pts[1] as Pt, [cx + 1.6 * flip, 21.2], [cx - 2.8 * flip, 23.2]], STEEL, 1);
    g.lineStyle(0.9, trim, 1);
    g.lineBetween(cx - 3.6 * flip, 24.8, cx + 4.4 * flip, 24.4);
    g.fillStyle(0xffffff, 0.7);
    g.fillRect(cx - 2.6 * flip - 0.5, 20.6, 1.4, 0.7);
    g.fillStyle(trim, 1);
    g.fillCircle(cx + 1.6 * flip, 22.8, 0.7);
  }
  if (tier < 2) return;
  // Tier 2: gorget at the throat and a riveted breastplate over the coat.
  g.fillStyle(INK, 1);
  g.fillEllipse(18, 20.4, 12.6, 4.2);
  g.fillStyle(tone(STEEL, -20), 1);
  g.fillEllipse(18, 20.6, 11.2, 3.2);
  g.fillStyle(STEEL, 1);
  g.fillEllipse(17.4, 20.1, 8.4, 2);
  const plate: Pt[] = [[12.8, 22], [23.2, 22], [22.6, 31], [18, 33.4], [13.4, 31]];
  poly(g, plate, tone(STEEL, -32), 1, 1.6);
  poly(g, [[12.8, 22], [18, 22], [18, 33.4], [13.4, 31]], tone(STEEL, 6), 1);
  poly(g, [[13.6, 22.8], [16, 22.8], [15.2, 30], [14, 29.4]], tone(STEEL, 55), 0.7);
  g.lineStyle(0.8, tone(STEEL, -45), 1);
  g.lineBetween(18, 22.4, 18, 33);
  g.lineStyle(0.9, trim, 1);
  g.lineBetween(13.2, 30.4, 22.8, 30.4);
  g.fillStyle(trim, 1);
  for (const [x, y] of [[14.6, 24.4], [21.4, 24.4], [15.4, 28.4], [20.6, 28.4]] as const) g.fillCircle(x, y, 0.6);
  if (tier < 3) return;
  // Tier 3: gilded rim and a small lantern crest on the chest.
  g.lineStyle(1.1, BRASS, 1);
  g.strokePoints(plate.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
  g.fillStyle(INK, 1);
  g.fillRoundedRect(16.2, 24.4, 3.6, 4.6, 1);
  g.fillStyle(BRASS, 1);
  g.fillRoundedRect(16.8, 25, 2.4, 3.4, 0.8);
  g.fillStyle(0xfff0c2, 1);
  g.fillCircle(18, 26.8, 0.9);
}
