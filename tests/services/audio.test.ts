import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioDirector, shotSound } from '@/services/audio';
import { updateAudioSettings } from '@/services/audioSettings';
import { music } from '@/services/music';

/** Minimal sound manager that records what the director asks for. */
function fakeSound() {
  const played: { key: string; volume?: number }[] = [];
  const sound = {
    play: (key: string, cfg?: { volume?: number }) => {
      played.push({ key, volume: cfg?.volume });
      return true;
    },
  };
  return { sound: sound as unknown as Phaser.Sound.BaseSoundManager, played };
}

describe('AudioDirector', () => {
  let director: AudioDirector | undefined;
  let setTrack: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    setTrack = vi.spyOn(music, 'setTrack').mockImplementation(() => undefined);
  });
  afterEach(() => {
    director?.destroy();
    director = undefined;
    updateAudioSettings({ muted: false });
    vi.restoreAllMocks();
  });

  it('maps watchman shots to sounds', () => {
    expect(shotSound('lamplighter')).toBe('shot_lamp');
    expect(shotSound('mothHunter')).toBe('shot_moth');
    expect(shotSound('bellringer')).toBeNull();
    expect(shotSound(undefined)).toBe('hit');
  });

  it('plays a death and coin sound, and big death for the boss', () => {
    const f = fakeSound();
    director = new AudioDirector(f.sound, () => 0);
    director.handle({ type: 'enemyDied', enemyId: 1, kind: 'longNight', x: 0, y: 0, coins: 5 });
    expect(f.played.map((p) => p.key)).toEqual(['die_big', 'coin']);
  });

  it('throttles rapid repeats of the same effect', () => {
    const f = fakeSound();
    let now = 0;
    director = new AudioDirector(f.sound, () => now);
    const hit = { type: 'enemyHit', enemyId: 1, x: 0, y: 0, damage: 1, fromX: 0, fromY: 0, source: 'lamplighter' } as const;
    director.handle(hit);
    now = 10;
    director.handle(hit);
    now = 200;
    director.handle(hit);
    expect(f.played.filter((p) => p.key === 'shot_lamp')).toHaveLength(2);
  });

  it('is silent while muted', () => {
    const f = fakeSound();
    director = new AudioDirector(f.sound, () => 0);
    updateAudioSettings({ muted: true });
    director.handle({ type: 'upgradeBought', id: 'flame', level: 1 });
    expect(f.played).toHaveLength(0);
  });

  it('asks the shared player for the night track at start and the boss track on a boss wave', () => {
    const f = fakeSound();
    director = new AudioDirector(f.sound, () => 0);
    expect(setTrack).toHaveBeenLastCalledWith('music_night');
    director.handle({ type: 'waveStarted', wave: 10, boss: true });
    expect(setTrack).toHaveBeenLastCalledWith('music_boss');
    director.handle({ type: 'waveCleared', wave: 10, bonus: 5 });
    expect(setTrack).toHaveBeenLastCalledWith('music_night');
  });
});
