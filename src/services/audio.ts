import type Phaser from 'phaser';
import type { GameEvent, SkillId, WatchmanKind } from '@/types/game';
import { getAudioSettings } from './audioSettings';
import { music, type Track } from './music';

/** Folder the generated clips live in (see scripts/make_audio.py). */
const BASE = 'audio/';

/** Every sound effect key; each maps to `audio/<key>.mp3`. */
export const SFX_KEYS = [
  'shot_lamp', 'shot_moth', 'flask_throw', 'flask_splash', 'bell', 'gong', 'heal', 'hit', 'die', 'die_big',
  'coin', 'buy', 'hire', 'star', 'tower_hit', 'tower_fall', 'wave_clear', 'wave_start', 'boss_intro', 'boss_phase',
  'skill_flare', 'skill_frost', 'skill_keg_fuse', 'skill_keg_boom', 'skill_dawn', 'skill_wind', 'skill_wall',
  'unlock', 'revive', 'click',
] as const;

/** A sound effect key. */
export type SfxKey = (typeof SFX_KEYS)[number];

/** Minimum gap (ms) between two plays of the same effect, so a barrage does not turn into noise. */
const MIN_GAP_MS: Partial<Record<SfxKey, number>> = {
  shot_lamp: 70, shot_moth: 120, flask_throw: 120, flask_splash: 120, hit: 45, die: 50, coin: 40, tower_hit: 120,
};

/** Per-effect gain, tuned so frequent sounds sit under rare, big ones. */
const GAIN: Partial<Record<SfxKey, number>> = {
  shot_lamp: 0.35, shot_moth: 0.5, flask_throw: 0.5, flask_splash: 0.5, hit: 0.3, die: 0.5, coin: 0.4, click: 0.5,
};

const SKILL_SFX: Record<SkillId, SfxKey> = {
  flareRain: 'skill_flare',
  stillfrost: 'skill_frost',
  powderKeg: 'skill_keg_fuse',
  dawnbreak: 'skill_dawn',
  secondWind: 'skill_wind',
  emberWall: 'skill_wall',
};

/** Queue every sound effect on a Phaser loader (music is handled by services/music). Call from a scene's preload. */
export function preloadAudio(load: Phaser.Loader.LoaderPlugin): void {
  load.setPath(BASE);
  for (const key of SFX_KEYS) load.audio(key, `${key}.mp3`);
  load.setPath('');
}

/** Sound for a watchman's shot, or null when that watchman is silent per hit (the Bellringer rings on shockwave). */
export function shotSound(source: WatchmanKind | undefined): SfxKey | null {
  switch (source) {
    case 'lamplighter': return 'shot_lamp';
    case 'mothHunter': return 'shot_moth';
    case 'tinker': return 'flask_splash';
    case 'bellringer':
    case 'chandler': return null;
    default: return 'hit'; // skills and burning ticks
  }
}

/**
 * Turns engine events into sound effects and picks the soundtrack track. It only listens: it never
 * feeds anything back into the engine. Effects go through Phaser's sound manager; music lives in
 * the app-wide player so it never restarts when screens change.
 */
export class AudioDirector {
  private readonly sound: Phaser.Sound.BaseSoundManager;
  private readonly now: () => number;
  private readonly lastPlayed = new Map<SfxKey, number>();

  /** Create the director; the night track is requested straight away (it continues from the menu). */
  constructor(sound: Phaser.Sound.BaseSoundManager, now: () => number = () => performance.now()) {
    this.sound = sound;
    this.now = now;
    music.setTrack('music_night');
  }

  /** Map one engine event to sounds. */
  handle(e: GameEvent): void {
    switch (e.type) {
      case 'enemyHit': {
        const key = shotSound(e.source);
        if (key) this.play(key);
        break;
      }
      case 'enemyDied':
        this.play(e.kind === 'longNight' ? 'die_big' : 'die');
        this.play('coin');
        break;
      case 'enemyRevived': this.play('revive'); break;
      case 'towerHit': this.play('tower_hit'); break;
      case 'towerHealed': this.play('heal'); break;
      case 'towerFell': this.play('tower_fall'); break;
      case 'waveStarted':
        this.play(e.boss ? 'boss_intro' : 'wave_start');
        this.setMusic(e.boss ? 'music_boss' : 'music_night');
        break;
      case 'waveCleared':
        this.play('wave_clear');
        this.setMusic('music_night');
        break;
      case 'shockwave': this.play('bell'); break;
      case 'skillUsed': this.play(SKILL_SFX[e.id]); break;
      case 'bombExploded': this.play('skill_keg_boom'); break;
      case 'bossPhase':
        this.play('boss_phase');
        if (e.phase === 3) this.play('gong'); // the darkness phase gets a deep toll on top
        break;
      case 'skillUnlocked': this.play('unlock'); break;
      case 'upgradeBought': this.play('buy'); break;
      case 'watchmanHired': this.play('hire'); break;
      case 'watchmanStarred': this.play('star'); break;
      case 'taskClaimed':
        this.play('unlock');
        this.play('coin');
        break;
      default: break;
    }
  }

  /** Play an effect with a touch of random pitch so repeats do not sound mechanical. */
  play(key: SfxKey): void {
    const settings = getAudioSettings();
    if (settings.muted) return;
    const gap = MIN_GAP_MS[key] ?? 0;
    const t = this.now();
    const last = this.lastPlayed.get(key);
    if (last !== undefined && t - last < gap) return;
    this.lastPlayed.set(key, t);
    const rate = key in GAIN ? 0.94 + Math.random() * 0.12 : 1;
    this.sound.play(key, { volume: (GAIN[key] ?? 0.8) * settings.sfx, rate });
  }

  /** Switch the soundtrack (night / boss); the player crossfades. */
  setMusic(key: Track): void {
    music.setTrack(key);
  }

  /** Nothing to release: effects are one-shots and music belongs to the app. */
  destroy(): void {
    this.lastPlayed.clear();
  }
}
