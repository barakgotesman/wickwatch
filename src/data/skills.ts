import type { SkillId } from '@/types/game';

export interface SkillDef {
  readonly cooldown: number;
  readonly unlockWave: number;
  /** True when the player picks a spot on the field. */
  readonly targeted: boolean;
}

export const SKILLS: Readonly<Record<SkillId, SkillDef>> = {
  flareRain: { cooldown: 18, unlockWave: 1, targeted: false },
  secondWind: { cooldown: 30, unlockWave: 2, targeted: false },
  stillfrost: { cooldown: 35, unlockWave: 3, targeted: false },
  powderKeg: { cooldown: 25, unlockWave: 4, targeted: true },
  emberWall: { cooldown: 28, unlockWave: 5, targeted: true },
  dawnbreak: { cooldown: 60, unlockWave: 6, targeted: false },
};

export const SKILL_ORDER: readonly SkillId[] = ['flareRain', 'secondWind', 'stillfrost', 'powderKeg', 'emberWall', 'dawnbreak'];
export const SKILL_SLOTS = 3;

/** Effect numbers. */
export const SKILL_FX = {
  flareRain: { flares: 9, damage: 16 },
  stillfrost: { seconds: 4 },
  powderKeg: { delay: 1.4, radius: 78, damage: 70 },
  dawnbreak: { damage: 30, bossMultiplier: 4 },
  secondWind: { seconds: 8, fireRateMul: 2 },
  emberWall: { seconds: 6, dps: 14, width: 230, height: 16 },
} as const;
