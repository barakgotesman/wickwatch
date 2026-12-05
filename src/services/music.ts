import { getAudioSettings, subscribeAudioSettings } from './audioSettings';

/** The two soundtrack loops (see scripts/make_audio.py). */
export type Track = 'music_night' | 'music_boss';

const FADE_SECONDS = 1.2;
const url = (track: Track): string => `${import.meta.env.BASE_URL}audio/${track}.mp3`;

/**
 * One soundtrack player for the whole app, so music keeps playing across screens instead of
 * restarting. It uses the Web Audio API: buffers loop without a gap and tracks crossfade through
 * gain nodes. Browsers only allow sound after a tap, so `unlock` is called from the first press.
 */
export class MusicPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<Track, Promise<AudioBuffer>>();
  private readonly voices = new Map<Track, { source: AudioBufferSourceNode; gain: GainNode }>();
  private target: Track = 'music_night';
  private wanted = false;
  private unsubscribe: (() => void) | null = null;

  /** Start (or keep) playing `track`, crossfading from whatever is playing. Safe to call repeatedly. */
  setTrack(track: Track): void {
    this.target = track;
    this.wanted = true;
    void this.sync();
  }

  /** Called on a user gesture: creates or resumes the audio context and starts the wanted track. */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.unsubscribe = subscribeAudioSettings(() => this.applyVolume());
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    void this.ctx.resume().then(() => this.sync());
    this.applyVolume();
  }

  /** True once the browser lets the audio context run (i.e. a real gesture has unlocked it). */
  isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Fully stop and release everything (tests, hot reload). */
  dispose(): void {
    this.voices.forEach((v) => v.source.stop());
    this.voices.clear();
    this.unsubscribe?.();
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
    this.wanted = false;
  }

  /** Pause the context while the tab is hidden so the music does not play in the background. */
  private readonly onVisibility = (): void => {
    if (!this.ctx) return;
    if (document.visibilityState === 'hidden') void this.ctx.suspend();
    else void this.ctx.resume();
  };

  /** Master volume follows mute and the music slider. */
  private applyVolume(): void {
    if (!this.ctx || !this.master) return;
    const { muted, music } = getAudioSettings();
    this.master.gain.setTargetAtTime(muted ? 0 : music, this.ctx.currentTime, 0.08);
  }

  /** Fetch and decode a track once. */
  private load(track: Track): Promise<AudioBuffer> {
    let p = this.buffers.get(track);
    if (!p && this.ctx) {
      const ctx = this.ctx;
      p = fetch(url(track))
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data));
      this.buffers.set(track, p);
    }
    return p ?? Promise.reject(new Error('audio not unlocked'));
  }

  /** Make the audible voices match the target track: start it if missing, fade the others out. */
  private async sync(): Promise<void> {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.wanted || ctx.state !== 'running') return;
    const track = this.target;
    try {
      if (!this.voices.has(track)) {
        const buffer = await this.load(track);
        if (this.target !== track || this.voices.has(track)) return; // changed or started meanwhile
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(master);
        source.start();
        this.voices.set(track, { source, gain });
      }
    } catch {
      return; // missing file or blocked audio: stay silent rather than break the game
    }
    const now = ctx.currentTime;
    this.voices.forEach((voice, key) => {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
      voice.gain.gain.linearRampToValueAtTime(key === this.target ? 1 : 0, now + FADE_SECONDS);
      if (key !== this.target) {
        window.setTimeout(() => {
          if (this.target !== key && this.voices.get(key) === voice) {
            voice.source.stop();
            this.voices.delete(key);
          }
        }, FADE_SECONDS * 1000 + 100);
      }
    });
  }
}

/** The app-wide soundtrack. */
export const music = new MusicPlayer();
