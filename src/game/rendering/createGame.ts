import Phaser from 'phaser';
import { FIELD } from '@/data/balance';
import type { GameSession } from '@/game/session/session';
import { BattleScene } from './BattleScene';

/** Create the Phaser game inside `parent`. The caller must call `destroy(true)` on unmount. */
export function createGame(parent: HTMLElement, session: GameSession): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: FIELD.width,
    height: FIELD.height,
    backgroundColor: '#0b0a14',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [new BattleScene(session)],
    audio: { noAudio: true },
    banner: false,
  });
}
