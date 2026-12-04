import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioDirector, shotSound } from '@/services/audio';
import { updateAudioSettings } from '@/services/audioSettings';

/** Minimal sound manager that records what the director asks for. */
function fakeSound() {
  const played: { key: string; volume?: number }[] = [];
  const loops: { key: string; volume: number }[] = [];
  const sound = {
    play: (key: string, cfg?: { volume?: number }) => {
      played.push({ key, volume: cfg?.volume });
      return true;
    },
    add: (key: string) => {
      const s = { volume: 0, play: () => true, destroy: () => undefined };
      loops.push({ key, get volume() { return s.volume; } });
      return s;
    },
  };
  return { sound: sound as unknown as Phaser.Sound.BaseSoundManager, played, loops };
}

describe('AudioDirector', () => {
  let director: AudioDirector | undefined;
  afterEach(() => {
    director?.destroy();
    director = undefined;
    updateAudioSettings({ muted: false });
    vi.useRealTimers();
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

  it('is silent while muted and fades the music out', () => {
    vi.useFakeTimers();
    const f = fakeSound();
    director = new AudioDirector(f.sound, () => 0);
    vi.advanceTimersByTime(2000);
    const night = f.loops.find((l) => l.key === 'music_night');
    expect(night?.volume).toBeGreaterThan(0.5);
    updateAudioSettings({ muted: true });
    director.handle({ type: 'upgradeBought', id: 'flame', level: 1 });
    expect(f.played).toHaveLength(0);
    vi.advanceTimersByTime(2000);
    expect(night?.volume).toBe(0);
  });

  it('crossfades to the boss track on a boss wave', () => {
    vi.useFakeTimers();
    const f = fakeSound();
    director = new AudioDirector(f.sound, () => 0);
    director.handle({ type: 'waveStarted', wave: 10, boss: true });
    vi.advanceTimersByTime(2000);
    expect(f.loops.find((l) => l.key === 'music_boss')?.volume).toBeGreaterThan(0.5);
    expect(f.loops.find((l) => l.key === 'music_night')?.volume).toBe(0);
  });
});
