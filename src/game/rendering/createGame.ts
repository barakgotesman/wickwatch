import Phaser from 'phaser';
import { FIELD } from '@/data/balance';
import type { GameSession } from '@/game/session/session';
import { BattleScene } from './BattleScene';

/**
 * Render scale: the canvas is drawn at 1x or 1.5x the logical 360x640 field and the camera zooms
 * to fit. 1.5x is a compromise between sharpness on dense phone screens and fill-rate cost.
 */
export function renderScale(): number {
  return typeof devicePixelRatio === 'number' && devicePixelRatio >= 1.5 ? 1.5 : 1;
}

/** Create the Phaser game inside `parent`. The caller must call `destroy(true)` on unmount. */
export function createGame(parent: HTMLElement, session: GameSession): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: FIELD.width * renderScale(),
    height: FIELD.height * renderScale(),
    backgroundColor: '#0b0a14',
    // ENVELOP fills the whole battlefield area (no side bars); the edges of the field may be cropped a little.
    scale: { mode: Phaser.Scale.ENVELOP, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new BattleScene(session)],
    banner: false,
  });
}
