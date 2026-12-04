import { useEffect } from 'react';
import { getAudioSettings, subscribeAudioSettings } from './audioSettings';

const url = (name: string): string => `${import.meta.env.BASE_URL}audio/${name}`;

/** Play the UI click once, honouring mute and the effects volume. Never throws (autoplay may be blocked). */
export function playClick(): void {
  const { muted, sfx } = getAudioSettings();
  if (muted || typeof Audio === 'undefined') return;
  const a = new Audio(url('click.mp3'));
  a.volume = 0.5 * sfx;
  void a.play().catch(() => undefined);
}

/**
 * Loop the night theme quietly while a menu screen is showing. Browsers block sound until the
 * first tap, so playback starts on the first pointer press. The track stops when the menu closes
 * (the battlefield starts its own music).
 */
export function useMenuMusic(active: boolean): void {
  useEffect(() => {
    if (!active || typeof Audio === 'undefined') return undefined;
    const audio = new Audio(url('music_night.mp3'));
    audio.loop = true;
    const apply = (): void => {
      const { muted, music } = getAudioSettings();
      audio.volume = muted ? 0 : Math.min(1, music * 0.7);
    };
    const start = (): void => {
      void audio.play().catch(() => undefined);
    };
    apply();
    start(); // works when the browser already allows sound; otherwise the first press does it
    const off = subscribeAudioSettings(apply);
    window.addEventListener('pointerdown', start, { once: true });
    return () => {
      off();
      window.removeEventListener('pointerdown', start);
      audio.pause();
      audio.src = '';
    };
  }, [active]);
}
