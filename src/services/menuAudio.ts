import { getAudioSettings } from './audioSettings';

const url = (name: string): string => `${import.meta.env.BASE_URL}audio/${name}`;

/** Play the UI click once, honouring mute and the effects volume. Never throws (autoplay may be blocked). */
export function playClick(): void {
  const { muted, sfx } = getAudioSettings();
  if (muted || typeof Audio === 'undefined') return;
  const a = new Audio(url('click.mp3'));
  a.volume = 0.5 * sfx;
  void a.play().catch(() => undefined);
}
