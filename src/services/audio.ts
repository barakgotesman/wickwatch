import type Phaser from 'phaser';
import type { GameEvent, SkillId, WatchmanKind } from '@/types/game';
import { getAudioSettings, subscribeAudioSettings } from './audioSettings';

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

/** Music loop keys, each shipped as ogg + mp3. */
export const MUSIC_KEYS = ['music_night', 'music_boss'] as const;

/** A music key. */
export type MusicKey = (typeof MUSIC_KEYS)[number];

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

/** Queue every audio file on a Phaser loader. Call from a scene's preload. */
export function preloadAudio(load: Phaser.Loader.LoaderPlugin): void {
  load.setPath(BASE);
  for (const key of SFX_KEYS) load.audio(key, `${key}.mp3`);
  for (const key of MUSIC_KEYS) load.audio(key, [`${key}.ogg`, `${key}.mp3`]);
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
 * Turns engine events into sound. It only listens: it never feeds anything back
 * into the engine. Works with any Phaser sound manager and obeys the shared settings.
 */
export class AudioDirector {
  private readonly sound: Phaser.Sound.BaseSoundManager;
  private readonly now: () => number;
  private readonly lastPlayed = new Map<SfxKey, number>();
  private readonly music = new Map<MusicKey, Phaser.Sound.BaseSound>();
  private target: MusicKey = 'music_night';
  private unsubscribe: () => void;
  private readonly goals = new Map<MusicKey, number>();
  private readonly fader: ReturnType<typeof setInterval>;

  /** Create the director and start the night loop (it begins once the browser unlocks audio). */
  constructor(sound: Phaser.Sound.BaseSoundManager, now: () => number = () => performance.now()) {
    this.sound = sound;
    this.now = now;
    this.unsubscribe = subscribeAudioSettings(() => this.applySettings());
    this.startMusic();
    this.fader = setInterval(() => this.tick(), 50);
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

  /** Switch the looping track, crossfading over about a second. */
  setMusic(key: MusicKey): void {
    if (this.target === key) return;
    this.target = key;
    this.applySettings();
  }

  /** Stop everything and release listeners. Call on scene shutdown. */
  destroy(): void {
    this.unsubscribe();
    clearInterval(this.fader);
    this.music.forEach((s) => s.destroy());
    this.music.clear();
  }

  /** Create both loops, silent; the active one is faded in by `applySettings`. */
  private startMusic(): void {
    for (const key of MUSIC_KEYS) {
      const s = this.sound.add(key, { loop: true, volume: 0 });
      this.music.set(key, s);
      s.play();
    }
    this.applySettings();
  }

  /** Set each loop's fade goal from mute, volume and the active track. */
  private applySettings(): void {
    const { muted, music } = getAudioSettings();
    this.music.forEach((_s, key) => this.goals.set(key, muted || key !== this.target ? 0 : music));
  }

  /** Move every loop's volume a small step toward its goal (about 1 s for a full fade). */
  private tick(): void {
    this.music.forEach((s, key) => {
      const sound = s as Phaser.Sound.BaseSound & { volume: number };
      const diff = (this.goals.get(key) ?? 0) - sound.volume;
      sound.volume = Math.abs(diff) < 0.03 ? sound.volume + diff : sound.volume + Math.sign(diff) * 0.03;
    });
  }
}
