import type { WatchmanKind } from '@/types/game';

export interface WatchmanDef {
  readonly damage: number;
  /** Shots per second. */
  readonly fireRate: number;
  readonly range: number;
  /** Horizontal offset from the tower centre for the muzzle (px). */
  readonly slotX: number;
}

export const WATCHMEN: Readonly<Record<WatchmanKind, WatchmanDef>> = {
  lamplighter: { damage: 7, fireRate: 1.25, range: 480, slotX: 0 },
};
