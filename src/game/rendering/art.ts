import Phaser from 'phaser';
import { ENEMIES } from '@/data/enemies';
import { FIELD } from '@/data/balance';
import type { EnemyKind, WatchmanKind } from '@/types/game';

type G = Phaser.GameObjects.Graphics;

const BODY: Record<EnemyKind, number> = { shambler: 0x4a3f7a, skitter: 0x6a3f80, bulwark: 0x3f4f70, gloamMoth: 0x4d4d88, snuffer: 0x6a6a82, mourner: 0x35666f, longNight: 0x3a1a60 };
const RIM: Record<EnemyKind, number> = { shambler: 0x9a8fd8, skitter: 0xd48fb8, bulwark: 0x8fb0d8, gloamMoth: 0xaab0f8, snuffer: 0xc8c8e0, mourner: 0x8fe0d4, longNight: 0xc05be8 };

/** Draw one Hollow silhouette centred at `c`. Each kind has its own readable shape. */
export function drawEnemyShape(g: G, kind: EnemyKind, c: number): void {
  const r = ENEMIES[kind].radius;
  const body = BODY[kind];
  const rim = RIM[kind];
  const eye = kind === 'longNight' ? 0xff4d6d : 0xffe08a;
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
export function drawWatchmanShape(g: G, kind: WatchmanKind): void {
  const col = { lamplighter: 0xffc766, bellringer: 0xd8b4fe, mothHunter: 0x8fd0ff, tinker: 0xff8a5c, chandler: 0x8ff0a4 }[kind];
  g.fillStyle(0x2a2238, 1);
  g.fillRoundedRect(5, 12, 14, 20, 4);
  g.fillStyle(col, 1);
  g.fillCircle(12, 9, 6);
  g.fillRect(8, 18, 8, 3);
  if (kind === 'bellringer') g.fillCircle(19, 22, 3);
  if (kind === 'mothHunter') g.fillRect(14, 16, 9, 2);
  if (kind === 'tinker') g.fillRect(2, 20, 5, 6);
  if (kind === 'chandler') g.fillRect(17, 14, 3, 8);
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
