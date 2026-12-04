import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MusicPlayer } from '@/services/music';

/** Records every voice the player starts, with a controllable fake Web Audio context. */
function installFakeAudio() {
  const starts: string[] = [];
  const stops: string[] = [];
  let created = 0;
  class FakeParam {
    value = 0;
    cancelScheduledValues() {}
    setValueAtTime(v: number) { this.value = v; }
    linearRampToValueAtTime(v: number) { this.value = v; }
    setTargetAtTime(v: number) { this.value = v; }
  }
  class FakeGain {
    gain = new FakeParam();
    connect(n: unknown) { return n; }
  }
  class FakeSource {
    buffer: { id: string } | null = null;
    loop = false;
    connect() { return new FakeGain(); }
    start() { starts.push(this.buffer?.id ?? '?'); }
    stop() { stops.push(this.buffer?.id ?? '?'); }
  }
  class FakeContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    constructor() { created += 1; }
    createGain() { return new FakeGain(); }
    createBufferSource() { return new FakeSource(); }
    decodeAudioData(data: ArrayBuffer) { return Promise.resolve({ id: new TextDecoder().decode(data) }); }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('document', { addEventListener: () => undefined, removeEventListener: () => undefined, visibilityState: 'visible' });
  vi.stubGlobal('window', { setTimeout: (fn: () => void) => { void fn; return 0; } });
  vi.stubGlobal('fetch', (url: string) => Promise.resolve({ arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url.includes('boss') ? 'boss' : 'night').buffer) }));
  return { starts, stops, contexts: () => created };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('MusicPlayer', () => {
  let rig: ReturnType<typeof installFakeAudio>;
  beforeEach(() => {
    rig = installFakeAudio();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('plays nothing until unlocked, then starts the requested track once', async () => {
    const player = new MusicPlayer();
    player.setTrack('music_night');
    await tick();
    expect(rig.starts).toEqual([]);
    player.unlock();
    await tick();
    await tick();
    expect(rig.starts).toEqual(['night']);
    player.setTrack('music_night'); // same track again (a screen change) must not restart it
    await tick();
    expect(rig.starts).toEqual(['night']);
    expect(rig.contexts()).toBe(1);
    player.dispose();
  });

  it('starts the boss track alongside for a crossfade when asked', async () => {
    const player = new MusicPlayer();
    player.unlock();
    player.setTrack('music_night');
    await tick();
    player.setTrack('music_boss');
    await tick();
    await tick();
    expect(rig.starts).toEqual(['night', 'boss']);
    player.dispose();
  });
});
