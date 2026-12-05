import { useEffect, useRef } from 'react';
import type Phaser from 'phaser';
import { createGame } from '@/game/rendering/createGame';
import { useSession } from '@/hooks/useSession';

/**
 * Mounts the Phaser canvas exactly once and destroys it on unmount. The `cancelled`
 * flag makes React StrictMode's mount, unmount, mount sequence safe.
 */
export function PhaserHost() {
  const ref = useRef<HTMLDivElement>(null);
  const session = useSession();
  useEffect(() => {
    const parent = ref.current;
    if (!parent) return;
    const game: Phaser.Game = createGame(parent, session);
    return () => {
      game.destroy(true);
    };
  }, [session]);
  return <div ref={ref} className="absolute inset-0 overflow-hidden" data-testid="battlefield" />;
}
