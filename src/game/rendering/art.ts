import Phaser from 'phaser';
import { ENEMIES } from '@/data/enemies';
import { FIELD } from '@/data/balance';
import type { EnemyKind, WatchmanKind } from '@/types/game';

type G = Phaser.GameObjects.Graphics;

const BODY: Record<EnemyKind, number> = { shambler: 0x4a3f7a, skitter: 0x6a3f80, bulwark: 0x3f4f70, gloamMoth: 0x4d4d88, snuffer: 0x6a6a82, mourner: 0x35666f, longNight: 0x3a1a60 };
const RIM: Record<EnemyKind, number> = { shambler: 0x9a8fd8, skitter: 0xd48fb8, bulwark: 0x8fb0d8, gloamMoth: 0xaab0f8, snuffer: 0xc8c8e0, mourner: 0x8fe0d4, longNight: 0xc05be8 };

/** Number of walk-cycle frames baked per enemy. */
export const ENEMY_FRAMES = 4;

const OUTLINE = 0x0d0a16;

/** Dark-outlined ellipse with a soft highlight, so flat shapes read as rounded bodies. */
function blob(g: G, cx: number, cy: number, rx: number, ry: number, base: number, light: number): void {
  g.fillStyle(OUTLINE, 1);
  g.fillEllipse(cx, cy, rx * 2 + 4, ry * 2 + 4);
  g.fillStyle(base, 1);
  g.fillEllipse(cx, cy, rx * 2, ry * 2);
  g.fillStyle(light, 0.5);
  g.fillEllipse(cx - rx * 0.25, cy - ry * 0.3, rx * 1.15, ry * 0.95);
}

/** A glowing eye with halo and a slit pupil. */
function eye(g: G, x: number, y: number, size: number, color: number): void {
  g.fillStyle(color, 0.28);
  g.fillCircle(x, y, size * 2.3);
  g.fillStyle(color, 1);
  g.fillCircle(x, y, size);
  g.fillStyle(0x000000, 0.85);
  g.fillRect(x - 0.5, y - size * 0.8, 1, size * 1.6);
}

/** A thick outlined limb segment. */
function limb(g: G, x0: number, y0: number, x1: number, y1: number, w: number, color: number): void {
  g.lineStyle(w + 2, OUTLINE, 1);
  g.lineBetween(x0, y0, x1, y1);
  g.lineStyle(w, color, 1);
  g.lineBetween(x0, y0, x1, y1);
}

/**
 * Draw one frame of a Hollow's walk cycle, centred at `c`. Each kind has its own
 * silhouette, shading and animated parts (legs, arms, wings, tendrils).
 */
export function drawEnemyFrame(g: G, kind: EnemyKind, frame: number, c: number): void {
  const r = ENEMIES[kind].radius;
  const body = BODY[kind];
  const rim = RIM[kind];
  const ph = (frame / ENEMY_FRAMES) * Math.PI * 2;
  const s = Math.sin(ph);
  const co = Math.cos(ph);
  switch (kind) {
    case 'shambler': {
      limb(g, c - 5, c + r * 0.5, c - 5 + s * 5, c + r + 7, 5, 0x2a2348); // legs
      limb(g, c + 5, c + r * 0.5, c + 5 - s * 5, c + r + 7, 5, 0x2a2348);
      blob(g, c, c, r * 0.85, r * 1.0, body, rim);
      g.fillStyle(0x2a2348, 1); // ragged hem
      for (let i = -2; i <= 2; i++) g.fillTriangle(c + i * 5 - 3, c + r * 0.7, c + i * 5 + 3, c + r * 0.7, c + i * 5, c + r * 0.7 + 6 + ((i + frame) % 2) * 3);
      limb(g, c - r * 0.7, c - r * 0.1, c - r - 4, c + r * 0.4 + s * 4, 4, body); // arms swing
      limb(g, c + r * 0.7, c - r * 0.1, c + r + 4, c + r * 0.4 - s * 4, 4, body);
      eye(g, c - 4, c - 4, 2.2, 0xffe08a);
      eye(g, c + 4, c - 4, 2.2, 0xffe08a);
      g.lineStyle(1.2, 0x120d1f, 1); // jagged mouth
      g.beginPath();
      g.moveTo(c - 5, c + 3);
      for (let i = 0; i < 6; i++) g.lineTo(c - 5 + i * 2, c + 3 + (i % 2) * 2.5);
      g.strokePath();
      break;
    }
    case 'skitter': {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const foot = c + side * (r + 7 - i * 1.5);
          const fy = c + 3 + (i - 1) * 4.5 + Math.sin(ph + i * 2.1 + (side > 0 ? Math.PI : 0)) * 2.5;
          limb(g, c + side * 3, c, c + side * (r + 1), c - 5 + i, 1.8, 0x3a2650);
          limb(g, c + side * (r + 1), c - 5 + i, foot, fy, 1.8, 0x3a2650);
        }
      }
      blob(g, c, c, r * 0.95, r * 0.7, body, rim);
      eye(g, c - 3.5, c - 2, 1.5, 0xff7aa8);
      eye(g, c, c - 3.5, 1.5, 0xff7aa8);
      eye(g, c + 3.5, c - 2, 1.5, 0xff7aa8);
      g.fillStyle(0xd8d0f0, 1); // mandibles
      g.fillTriangle(c - 3, c + 3, c - 1, c + 3, c - 2, c + 7);
      g.fillTriangle(c + 1, c + 3, c + 3, c + 3, c + 2, c + 7);
      break;
    }
    case 'bulwark': {
      const lift = Math.abs(s) * 4; // heavy stomp
      limb(g, c - 9, c + r * 0.5, c - 10, c + r + 6 - (s > 0 ? lift : 0), 8, 0x232b3e);
      limb(g, c + 9, c + r * 0.5, c + 10, c + r + 6 - (s < 0 ? lift : 0), 8, 0x232b3e);
      limb(g, c - r + 2, c - 4, c - r - 5, c + 6 + s * 3, 7, body); // arms
      limb(g, c + r - 2, c - 4, c + r + 5, c + 6 - s * 3, 7, body);
      blob(g, c, c, r * 0.95, r * 0.9, body, rim);
      g.fillStyle(0x1b2234, 1); // armour plates with rivets
      for (let i = 0; i < 3; i++) {
        g.fillRoundedRect(c - r * 0.8, c - r * 0.45 + i * (r * 0.5), r * 1.6, r * 0.38, 3);
        g.fillStyle(0x9ab4d8, 1);
        g.fillCircle(c - r * 0.65, c - r * 0.26 + i * (r * 0.5), 1.4);
        g.fillCircle(c + r * 0.65, c - r * 0.26 + i * (r * 0.5), 1.4);
        g.fillStyle(0x1b2234, 1);
      }
      g.lineStyle(1.5, 0xff8a3d, 0.9); // glowing seams
      g.lineBetween(c, c - r * 0.45, c, c + r * 0.9);
      g.fillStyle(0x9ab4d8, 1); // shoulder spikes
      g.fillTriangle(c - r, c - r * 0.5, c - r - 7, c - r * 0.9, c - r + 2, c - r * 0.1);
      g.fillTriangle(c + r, c - r * 0.5, c + r + 7, c - r * 0.9, c + r - 2, c - r * 0.1);
      blob(g, c, c - r * 0.95, r * 0.38, r * 0.3, 0x2a3350, rim); // small head
      g.fillStyle(0xff8a3d, 1);
      g.fillRect(c - r * 0.28, c - r * 1.0, r * 0.56, 2.5);
      break;
    }
    case 'gloamMoth': {
      const flap = co; // 1 up, 0 mid, -1 down
      for (const side of [-1, 1]) {
        const tipX = c + side * (r + 11);
        const tipY = c - r * 0.9 * flap - 2;
        g.fillStyle(OUTLINE, 1);
        g.fillTriangle(c + side * 2, c - 2, tipX + side * 2, tipY - 2, c + side * (r + 5), c + r * 0.7 + flap * 3);
        g.fillStyle(body, 1);
        g.fillTriangle(c + side * 2, c - 2, tipX, tipY, c + side * (r + 3), c + r * 0.6 + flap * 3);
        g.fillStyle(rim, 0.5);
        g.fillTriangle(c + side * 2, c - 2, tipX - side * 3, tipY + 3, c + side * (r - 2), c + r * 0.2);
        g.lineStyle(1, rim, 0.8); // wing veins
        g.lineBetween(c + side * 2, c - 2, tipX - side * 2, tipY + 1);
        g.lineBetween(c + side * 2, c - 1, c + side * (r + 2), c + r * 0.4 + flap * 2);
      }
      blob(g, c, c + 2, 3.6, 8.5, 0x2a2a52, rim);
      eye(g, c - 2.6, c - 3, 2, 0xc8d0ff);
      eye(g, c + 2.6, c - 3, 2, 0xc8d0ff);
      g.lineStyle(1, rim, 1); // antennae
      g.lineBetween(c - 2, c - 7, c - 6 - s * 2, c - 13);
      g.lineBetween(c + 2, c - 7, c + 6 + s * 2, c - 13);
      g.fillStyle(0xc8d0ff, 0.7); // wing dust
      g.fillCircle(c - r - 2, c + 8 + frame, 1);
      g.fillCircle(c + r + 2, c + 10 - frame, 1);
      break;
    }
    case 'snuffer': {
      for (let i = 0; i < 3; i++) {
        g.fillStyle(0x000000, 0.35 - i * 0.08); // smoke wisps rise and drift
        g.fillCircle(c + Math.sin(ph + i) * 4, c - r - 6 - i * 6 - (frame % 2), 4 - i * 0.8);
      }
      g.fillStyle(OUTLINE, 1);
      g.fillTriangle(c, c - r - 7, c - r * 0.95 - 2, c + r * 0.7 + 2, c + r * 0.95 + 2, c + r * 0.7 + 2);
      g.fillStyle(body, 1);
      g.fillTriangle(c, c - r - 4, c - r * 0.95, c + r * 0.7, c + r * 0.95, c + r * 0.7);
      g.fillStyle(rim, 0.4);
      g.fillTriangle(c - 2, c - r, c - r * 0.8, c + r * 0.5, c - 2, c + r * 0.5);
      g.fillStyle(body, 1); // wavy hem
      for (let i = -2; i <= 2; i++) g.fillTriangle(c + i * 6 - 3, c + r * 0.7, c + i * 6 + 3, c + r * 0.7, c + i * 6, c + r * 0.7 + 5 + ((i + frame) % 2) * 3);
      g.fillStyle(0x08060f, 1); // hollow face
      g.fillEllipse(c, c - 2, r * 0.9, r * 0.8);
      eye(g, c - 3.5, c - 3, 1.8, 0xffffff);
      eye(g, c + 3.5, c - 3, 1.8, 0xffffff);
      g.fillStyle(0xb8b8d0, 1); // the snuffer cap in its hand
      g.fillTriangle(c + r * 0.9, c + 2, c + r * 0.9 + 9, c + 2 + s * 2, c + r * 0.9 + 4, c + 14 + s * 2);
      break;
    }
    case 'mourner': {
      for (let i = 0; i < 5; i++) {
        g.fillStyle(body, 0.9 - i * 0.14); // ghostly tail, wavy
        g.fillCircle(c + Math.sin(ph + i * 0.9) * (3 + i), c + r * 0.6 + i * 4.5, 6 - i * 0.9);
      }
      g.fillStyle(OUTLINE, 1);
      g.fillTriangle(c, c - r - 3, c - r - 4, c + r * 0.8, c + r + 4, c + r * 0.8);
      g.fillStyle(body, 1);
      g.fillTriangle(c, c - r, c - r - 1, c + r * 0.8, c + r + 1, c + r * 0.8);
      g.fillStyle(rim, 0.35);
      g.fillTriangle(c - 1, c - r + 2, c - r + 2, c + r * 0.6, c - 1, c + r * 0.6);
      g.fillStyle(0x06161a, 1); // hood opening
      g.fillEllipse(c, c - r * 0.35, r * 0.85, r * 0.9);
      eye(g, c - 3, c - r * 0.4, 1.7, 0x7fffe8);
      eye(g, c + 3, c - r * 0.4, 1.7, 0x7fffe8);
      g.fillStyle(0xd8f0e8, 1); // clasped bony hands
      g.fillCircle(c - 3, c + 3 + s, 2.2);
      g.fillCircle(c + 3, c + 3 + s, 2.2);
      break;
    }
    case 'longNight': {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.15 + (i / 5) * Math.PI * 1.3; // tendrils below the body sway
        const sway = Math.sin(ph + i) * 6;
        limb(g, c + Math.cos(a) * r * 0.5, c + r * 0.3, c + Math.cos(a) * (r + 8) + sway, c + r * 0.9 + 12 + Math.sin(a) * 8, 5, 0x1a0b30);
      }
      blob(g, c, c, r * 0.95, r, body, rim);
      for (let i = 0; i < 16; i++) { // constellation on the body
        g.fillStyle(0xffffff, 0.35 + ((i * 7) % 5) / 10);
        g.fillCircle(c + Math.cos(i * 2.4) * r * 0.62 * ((i % 4) / 3 + 0.3), c + Math.sin(i * 1.9) * r * 0.7 * ((i % 3) / 2 + 0.2), i % 5 === 0 ? 1.5 : 0.9);
      }
      g.fillStyle(OUTLINE, 1); // crown of horns
      g.fillTriangle(c - r * 0.7, c - r * 0.6, c - r * 0.55, c - r * 1.55, c - r * 0.2, c - r * 0.8);
      g.fillTriangle(c + r * 0.7, c - r * 0.6, c + r * 0.55, c - r * 1.55, c + r * 0.2, c - r * 0.8);
      g.fillTriangle(c - r * 0.15, c - r * 0.85, c, c - r * 1.75, c + r * 0.15, c - r * 0.85);
      g.fillStyle(rim, 1);
      g.fillTriangle(c - r * 0.62, c - r * 0.62, c - r * 0.55, c - r * 1.4, c - r * 0.27, c - r * 0.8);
      g.fillTriangle(c + r * 0.62, c - r * 0.62, c + r * 0.55, c - r * 1.4, c + r * 0.27, c - r * 0.8);
      const pulse = 4.6 + Math.sin(ph) * 0.6;
      eye(g, c, c - r * 0.2, pulse, 0xff4d6d);
      eye(g, c - r * 0.5, c - r * 0.05, 3, 0xff4d6d);
      eye(g, c + r * 0.5, c - r * 0.05, 3, 0xff4d6d);
      g.fillStyle(0xff8a3d, 0.9); // glowing mouth with teeth
      g.fillEllipse(c, c + r * 0.4, r * 0.9, r * 0.28 + Math.abs(s) * 2);
      g.fillStyle(0x120d1f, 1);
      for (let i = -3; i <= 3; i++) g.fillTriangle(c + i * 4 - 1.5, c + r * 0.3, c + i * 4 + 1.5, c + r * 0.3, c + i * 4, c + r * 0.3 + 5);
      break;
    }
  }
}

/** Soldier figure (28x42, feet on the bottom edge), one silhouette and colour per role. */
export function drawWatchmanShape(g: G, kind: WatchmanKind): void {
  const accent = { lamplighter: 0xffc766, bellringer: 0xd8b4fe, mothHunter: 0x8fd0ff, tinker: 0xff8a5c, chandler: 0x8ff0a4 }[kind];
  const cloak = { lamplighter: 0x3a3050, bellringer: 0x4a3a6a, mothHunter: 0x2f4058, tinker: 0x5a3a30, chandler: 0xd8d4e8 }[kind];
  const skin = 0xe8c9a0;
  g.fillStyle(0x1a1626, 1); // boots
  g.fillRoundedRect(7, 37, 6, 5, 2);
  g.fillRoundedRect(15, 37, 6, 5, 2);
  g.fillStyle(OUTLINE, 1); // cloak body
  g.fillTriangle(14, 14, 3, 39, 25, 39);
  g.fillStyle(cloak, 1);
  g.fillTriangle(14, 15, 5, 38, 23, 38);
  g.fillStyle(accent, 0.55);
  g.fillRect(8, 26, 12, 2); // belt
  g.fillStyle(OUTLINE, 1);
  g.fillCircle(14, 10, 7.5);
  g.fillStyle(skin, 1);
  g.fillCircle(14, 10, 6);
  g.fillStyle(0x1a1626, 1);
  g.fillRect(11.5, 9.5, 1.6, 1.8); // eyes
  g.fillRect(15, 9.5, 1.6, 1.8);
  switch (kind) {
    case 'lamplighter':
      g.fillStyle(cloak, 1); // cap
      g.fillRoundedRect(7, 2, 14, 6, 3);
      g.fillStyle(0x6a5a3a, 1); // lamp pole
      g.fillRect(23, 4, 2, 36);
      g.fillStyle(accent, 1);
      g.fillRoundedRect(20, 0, 8, 8, 2);
      g.fillStyle(0xfff0c2, 1);
      g.fillRect(22, 2, 4, 4);
      break;
    case 'bellringer':
      g.fillStyle(cloak, 1); // hood
      g.fillTriangle(14, 0, 6, 12, 22, 12);
      g.fillStyle(0xc8a24a, 1); // hand bell
      g.fillTriangle(23, 20, 18, 31, 28, 31);
      g.fillRect(17, 31, 12, 2);
      g.fillCircle(23, 34, 1.6);
      g.fillStyle(0x6a5a3a, 1);
      g.fillRect(22.5, 16, 1.5, 5);
      break;
    case 'mothHunter':
      g.fillStyle(0x1f2a3a, 1); // wide-brim hat
      g.fillEllipse(14, 5.5, 20, 5);
      g.fillRoundedRect(9, 0, 10, 7, 3);
      g.fillStyle(accent, 1); // goggles
      g.fillCircle(11.5, 10, 2.3);
      g.fillCircle(16.5, 10, 2.3);
      g.lineStyle(2.4, OUTLINE, 1); // long rifle
      g.lineBetween(1, 30, 27, 17);
      g.lineStyle(1.6, 0x8a8aa8, 1);
      g.lineBetween(1, 30, 27, 17);
      g.fillStyle(accent, 1);
      g.fillCircle(8, 26.5, 1.6); // scope
      break;
    case 'tinker':
      g.fillStyle(0x3a2a22, 1); // cap and goggles pushed up
      g.fillRoundedRect(7, 2, 14, 5, 3);
      g.fillStyle(accent, 1);
      g.fillCircle(11, 6, 2);
      g.fillCircle(17, 6, 2);
      g.fillStyle(0x6ad89a, 1); // flask backpack
      g.fillCircle(3, 22, 4.5);
      g.fillStyle(0xffc766, 0.9);
      g.fillCircle(3, 23, 2.4);
      g.fillStyle(0x8a8aa8, 1); // wrench
      g.fillRect(22, 22, 2, 10);
      g.fillCircle(23, 21, 2.8);
      break;
    case 'chandler':
      g.fillStyle(0xf0ecfa, 1); // candle crown
      for (const x of [9, 14, 19]) {
        g.fillRect(x - 1, 1, 2, 4);
        g.fillStyle(accent, 1);
        g.fillCircle(x, 0.5, 1.3);
        g.fillStyle(0xf0ecfa, 1);
      }
      g.fillStyle(accent, 1); // candle bundle in hand
      g.fillRoundedRect(21, 22, 5, 9, 1.5);
      g.fillStyle(0xfff0c2, 1);
      g.fillCircle(23.5, 21, 1.6);
      break;
  }
}

/** A wooden ledge with brackets and railing posts, built onto the tower for a soldier to stand on. */
export function drawPost(g: G): void {
  g.fillStyle(OUTLINE, 1);
  g.fillRect(0, 6, 44, 8);
  g.fillStyle(0x6a4a30, 1);
  g.fillRect(1, 7, 42, 5);
  g.fillStyle(0x8a6a48, 1);
  g.fillRect(1, 7, 42, 2);
  g.fillStyle(0x4a3424, 1);
  g.fillTriangle(8, 13, 20, 13, 8, 20);
  g.fillTriangle(24, 13, 36, 13, 36, 20);
  g.fillStyle(0x3a2a1c, 1);
  g.fillRect(1, 1, 2, 6);
  g.fillRect(41, 1, 2, 6);
}

/**
 * Bake the static scenery into separate textures so each layer can be lit,
 * swayed or blended independently: sky, stars, moon, two skylines, ground + tower, lantern glow.
 */
export function drawScenery(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  const W = FIELD.width;
  const H = FIELD.height;
  const bake = (key: string, w: number, h: number, draw: () => void) => {
    g.clear();
    draw();
    g.generateTexture(key, w, h);
  };

  bake('sky', W, H, () => {
    const bands = 32;
    for (let i = 0; i < bands; i++) {
      const t = i / (bands - 1);
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(new Phaser.Display.Color(8, 7, 24), new Phaser.Display.Color(64, 36, 64), 1, t);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      g.fillRect(0, (H / bands) * i, W, H / bands + 1);
    }
  });
  bake('stars', W, H, () => {
    for (let i = 0; i < 70; i++) {
      const x = (i * 137) % W;
      const y = (i * 71) % 330;
      g.fillStyle(0xffffff, 0.35 + ((i * 13) % 6) / 10);
      g.fillCircle(x, y, i % 9 === 0 ? 1.6 : 0.9);
    }
  });
  bake('moon', 120, 120, () => {
    for (let i = 14; i >= 1; i--) {
      g.fillStyle(0xbfc6ff, 0.025);
      g.fillCircle(60, 60, 14 + i * 3.2);
    }
    g.fillStyle(0xeef0ff, 1);
    g.fillCircle(60, 60, 16);
    g.fillStyle(0xcfd4f5, 1);
    g.fillCircle(55, 56, 4);
    g.fillCircle(66, 65, 3);
  });
  const skyline = (key: string, color: number, base: number, seed: number, tall: number) =>
    bake(key, W, H, () => {
      g.fillStyle(color, 1);
      for (let i = 0; i < 9; i++) {
        const x = i * 42 - 8;
        const h = 40 + ((i * seed) % tall);
        g.fillRect(x, base - h, 36, h + 90);
        g.fillTriangle(x - 2, base - h, x + 38, base - h, x + 18, base - h - 20 - ((i * 7) % 14));
        g.fillStyle(0x000000, 0.35); // dark windows give the ruins texture
        g.fillRect(x + 8, base - h + 14, 6, 9);
        g.fillRect(x + 22, base - h + 30, 6, 9);
        g.fillStyle(color, 1);
      }
    });
  skyline('skylineFar', 0x2a2440, 440, 29, 70);
  skyline('skylineNear', 0x1c1730, 480, 41, 55);
  bake('groundTower', W, H, () => {
    g.fillStyle(0x15111f, 1);
    g.fillRect(0, FIELD.towerY - 6, W, H - FIELD.towerY + 6);
    g.fillStyle(0x2a2238, 1);
    g.fillRect(0, FIELD.towerY - 6, W, 3);
    for (let i = 0; i < 24; i++) {
      g.fillStyle(0x241d34, 1);
      g.fillRect((i * 53) % W, FIELD.towerY + 4 + ((i * 29) % 70), 14 + (i % 4) * 6, 3);
    }
    const tx = FIELD.towerX;
    const ty = FIELD.towerY;
    g.fillStyle(0x3a3150, 1);
    g.fillRect(tx - 22, ty - 52, 44, 60);
    g.fillStyle(0x2a2338, 1);
    for (let i = 0; i < 4; i++) g.fillRect(tx - 22, ty - 46 + i * 14, 44, 2); // brick courses
    g.fillStyle(0x4a4064, 1);
    g.fillRect(tx - 26, ty - 60, 52, 10);
    g.fillStyle(0xffc766, 1);
    g.fillRect(tx - 9, ty - 84, 18, 24);
    g.fillStyle(0xfff0c2, 1);
    g.fillRect(tx - 4, ty - 79, 8, 14);
    g.fillStyle(0x4a4064, 1);
    g.fillTriangle(tx - 14, ty - 84, tx + 14, ty - 84, tx, ty - 100);
  });
  bake('lanternGlow', 128, 128, () => {
    for (let i = 40; i >= 1; i--) {
      g.fillStyle(0xffb347, 0.02);
      g.fillCircle(64, 64, (64 * i) / 40);
    }
  });
  g.destroy();
}

/** Highest Ironwork level that still adds a new piece to the tower; later levels just make the runes brighter. */
export const IRONWORK_TIERS = 8;

/** Bake the extra art that upgrades reveal: tower tiers, banner, flame, plume and soft glow. */
export function drawUpgradeArt(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  const W = FIELD.width;
  const H = FIELD.height;
  const tx = FIELD.towerX;
  const ty = FIELD.towerY;
  const bake = (key: string, w: number, h: number, draw: () => void) => {
    g.clear();
    draw();
    g.generateTexture(key, w, h);
  };
  const stone = 0x4a4064;
  const dark = 0x2a2238;

  // One texture per Ironwork tier; each is the piece that tier adds to the tower.
  bake('tier-1', W, H, () => {
    g.fillStyle(stone, 1); // stone buttress around the base
    g.fillRect(tx - 34, ty - 12, 68, 20);
    g.fillTriangle(tx - 34, ty - 12, tx - 22, ty - 34, tx - 22, ty - 12);
    g.fillTriangle(tx + 34, ty - 12, tx + 22, ty - 34, tx + 22, ty - 12);
  });
  bake('tier-2', W, H, () => {
    g.fillStyle(stone, 1); // battlements on the deck
    for (let i = 0; i < 5; i++) g.fillRect(tx - 26 + i * 12, ty - 69, 8, 9);
  });
  bake('tier-3', W, H, () => {
    for (const y of [ty - 42, ty - 22]) {
      g.fillStyle(0x1a1626, 1); // iron bands with rivets
      g.fillRect(tx - 23, y, 46, 5);
      g.fillStyle(0x9a94b8, 1);
      for (let i = 0; i < 6; i++) g.fillCircle(tx - 18 + i * 7, y + 2.5, 1.2);
    }
  });
  bake('tier-4', W, H, () => {
    for (const side of [-1, 1]) {
      const x = tx + side * 48;
      g.fillStyle(dark, 1); // brazier stands
      g.fillRect(x - 2, ty - 10, 4, 16);
      g.fillRect(x - 8, ty - 14, 16, 5);
      g.fillStyle(0x6a3a22, 1);
      g.fillRect(x - 6, ty - 18, 12, 5);
    }
  });
  bake('tier-5', W, H, () => {
    for (const side of [-1, 1]) {
      // Low outer wall with spikes.
      const x0 = side < 0 ? 0 : tx + 74;
      g.fillStyle(0x2f2745, 1);
      g.fillRect(x0, ty - 14, tx - 74, 22);
      g.fillStyle(0x5a5078, 1);
      for (let x = x0 + 4; x < x0 + tx - 78; x += 14) g.fillTriangle(x, ty - 14, x + 5, ty - 14, x + 2.5, ty - 25);
    }
  });
  bake('tier-6', W, H, () => {
    g.fillStyle(dark, 1); // banner poles; the flags sway as separate sprites
    g.fillRect(tx - 34, ty - 104, 2, 44);
    g.fillRect(tx + 32, ty - 104, 2, 44);
  });
  bake('tier-7', W, H, () => {
    g.lineStyle(2, 0xffd27a, 1); // gold trim and a gem on the spire
    g.strokeRect(tx - 10, ty - 85, 20, 26);
    g.fillStyle(0xffd27a, 1);
    g.fillCircle(tx, ty - 102, 3.5);
    g.fillStyle(0xff4d6d, 1);
    g.fillCircle(tx, ty - 102, 1.6);
  });
  bake('tier-8', W, H, () => {
    g.lineStyle(2, 0x8fd0ff, 0.9); // rune ring on the ground
    g.strokeEllipse(tx, ty + 14, 170, 30);
    g.strokeEllipse(tx, ty + 14, 120, 20);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillStyle(0x8fd0ff, 1);
      g.fillCircle(tx + Math.cos(a) * 85, ty + 14 + Math.sin(a) * 15, 2);
    }
  });
  bake('banner', 26, 36, () => {
    g.fillStyle(0xb02a4a, 1);
    g.fillTriangle(0, 0, 24, 0, 0, 32);
    g.fillStyle(0xffd27a, 1);
    g.fillRect(0, 0, 24, 3);
    g.fillCircle(6, 9, 2.5);
  });
  bake('flame', 40, 56, () => {
    g.fillStyle(0xffe08a, 1);
    g.fillEllipse(20, 36, 20, 28);
    g.fillTriangle(10, 34, 30, 34, 20, 2);
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(20, 40, 8, 14);
  });
  bake('flask', 10, 12, () => {
    g.fillStyle(0xffc766, 1);
    g.fillCircle(5, 8, 4);
    g.fillStyle(0xff6a2a, 1);
    g.fillCircle(5, 9, 2.4);
    g.fillStyle(0x9a94b8, 1);
    g.fillRect(4, 1, 2, 3);
  });
  bake('plume', 8, 16, () => {
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(0, 16, 8, 16, 5, 0);
  });
  bake('softGlow', 64, 64, () => {
    for (let i = 20; i >= 1; i--) {
      g.fillStyle(0xffffff, 0.04);
      g.fillCircle(32, 32, (32 * i) / 20);
    }
  });
  g.destroy();
}
