#!/usr/bin/env python3
"""Synthesise every Wickwatch sound effect and the two music loops from scratch.

Usage:  python3 scripts/make_audio.py            (writes public/audio/*.mp3 and music *.ogg)

Only numpy and ffmpeg are needed. Everything is generated from oscillators, noise,
envelopes and FFT filters, so there are no samples to license. A fixed RNG seed makes
the output reproducible. Music loops are rendered circularly (notes and reverb wrap
around the end) so they repeat without a seam.
"""
from __future__ import annotations

import os
import subprocess
import tempfile
import wave

import numpy as np

SR = 32000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "audio")
rng = np.random.default_rng(7)


# ----------------------------------------------------------------------------- building blocks
def midi(n: float) -> float:
    """MIDI note number to frequency in Hz."""
    return 440.0 * 2 ** ((n - 69) / 12)


def tt(d: float) -> np.ndarray:
    """Time axis in seconds for a duration."""
    return np.arange(int(SR * d)) / SR


def env(d: float, attack: float = 0.003, tau: float = 0.2) -> np.ndarray:
    """Linear attack then exponential decay."""
    x = tt(d)
    return np.minimum(1.0, x / max(attack, 1e-4)) * np.exp(-x / tau)


def swell(d: float, rise: float, fall: float) -> np.ndarray:
    """Smooth rise then fall envelope (for pads and risers)."""
    x = tt(d)
    return np.clip(x / max(rise, 1e-4), 0, 1) ** 1.5 * np.clip((d - x) / max(fall, 1e-4), 0, 1) ** 1.5


def sine(f: float, d: float) -> np.ndarray:
    return np.sin(2 * np.pi * f * tt(d))


def sweep(f0: float, f1: float, d: float) -> np.ndarray:
    """Sine with an exponential pitch glide from f0 to f1."""
    x = tt(d)
    freq = f0 * (f1 / f0) ** (x / d)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR)


def saw(f: float, d: float, detune: float = 0.0) -> np.ndarray:
    """Band-limited saw (additive), so it does not alias."""
    x = tt(d)
    f = f * (1 + detune)
    out = np.zeros_like(x)
    for k in range(1, int((SR / 2 - 200) / f) + 1):
        out += np.sin(2 * np.pi * f * k * x) / k
    return out * (2 / np.pi)


def noise(d: float) -> np.ndarray:
    return rng.uniform(-1, 1, int(SR * d))


def _filter(x: np.ndarray, mask_fn) -> np.ndarray:
    """Zero-phase filtering in the frequency domain."""
    n = len(x)
    spec = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(spec * mask_fn(freqs), n)


def lp(x: np.ndarray, fc: float, order: int = 2) -> np.ndarray:
    return _filter(x, lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order)))


def hp(x: np.ndarray, fc: float, order: int = 2) -> np.ndarray:
    return _filter(x, lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * order)))


def bp(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    return hp(lp(x, hi), lo)


def reverb(x: np.ndarray, rt: float = 1.2, mix: float = 0.3, circular: bool = False) -> np.ndarray:
    """Convolution reverb with a decaying-noise impulse. `circular` wraps the tail (for loops)."""
    ir_len = int(SR * rt)
    ir = rng.normal(0, 1, ir_len) * np.exp(-tt(rt) * 6.9 / rt)
    ir = lp(ir, 5000, 1)
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    n = len(x)
    if circular:
        size = n
        ir_c = np.zeros(size)
        ir_c[: min(ir_len, size)] = ir[: min(ir_len, size)]
        wet = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir_c), size)
    else:
        size = n + ir_len
        wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)
        x = np.pad(x, (0, size - n))
    return x * (1 - mix * 0.5) + wet * mix * 1.5


def fade(x: np.ndarray, a: float = 0.002, r: float = 0.01) -> np.ndarray:
    x = x.copy()
    na, nr = int(SR * a), int(SR * r)
    if na:
        x[:na] *= np.linspace(0, 1, na)
    if nr:
        x[-nr:] *= np.linspace(1, 0, nr)
    return x


def mix(*sigs, gains=None) -> np.ndarray:
    n = max(len(s) for s in sigs)
    out = np.zeros(n)
    for i, s in enumerate(sigs):
        out[: len(s)] += s * (gains[i] if gains else 1.0)
    return out


def place(buf: np.ndarray, start: float, sig: np.ndarray, wrap: bool = False) -> None:
    """Add `sig` into `buf` at `start` seconds; with `wrap` it continues past the end (loops)."""
    i = int(start * SR)
    n = len(buf)
    if wrap:
        idx = (i + np.arange(len(sig))) % n
        np.add.at(buf, idx, sig)
    else:
        j = min(n, i + len(sig))
        if j > i:
            buf[i:j] += sig[: j - i]


def norm(x: np.ndarray, peak: float = 0.9) -> np.ndarray:
    m = np.max(np.abs(x)) + 1e-9
    return x / m * peak


def save(name: str, x: np.ndarray, formats=("mp3",), bitrate="64k") -> None:
    """Write 16-bit mono WAV to a temp file and encode it with ffmpeg."""
    os.makedirs(OUT, exist_ok=True)
    x = np.clip(x, -1, 1)
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, name + ".wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((x * 32767).astype(np.int16).tobytes())
        for fmt in formats:
            codec = ["-c:a", "libmp3lame", "-b:a", bitrate] if fmt == "mp3" else ["-c:a", "libvorbis", "-b:a", bitrate]
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-ac", "1", "-ar", str(SR), *codec, os.path.join(OUT, f"{name}.{fmt}")], check=True)
    print(f"  {name}: {len(x) / SR:.2f}s")


def bell_tone(f0: float, d: float, tau: float = 0.9) -> np.ndarray:
    """Inharmonic partials give a metallic bell."""
    out = np.zeros(int(SR * d))
    for i, (ratio, amp) in enumerate([(1, 1), (2.0, 0.6), (2.76, 0.45), (5.4, 0.25), (8.93, 0.14)]):
        out += amp * sine(f0 * ratio, d) * env(d, 0.001, tau / (1 + i * 0.7))
    return out


# ----------------------------------------------------------------------------- sound effects
def make_sfx() -> None:
    print("sound effects")
    save("shot_lamp", norm(reverb(mix(sweep(1900, 420, 0.16) * env(0.16, 0.001, 0.05), hp(noise(0.05), 3000) * env(0.05, 0.001, 0.01) * 0.3), 0.25, 0.15), 0.8))
    crack = mix(lp(noise(0.3), 6000) * env(0.3, 0.001, 0.025) * 0.9, sweep(200, 45, 0.35) * env(0.35, 0.001, 0.12) * 0.8, sine(1900, 0.4) * env(0.4, 0.001, 0.15) * 0.12)
    save("shot_moth", norm(reverb(crack, 0.6, 0.25), 0.9))
    whoosh = mix(lp(noise(0.35), 900) * swell(0.35, 0.12, 0.2), lp(noise(0.35), 3000) * swell(0.35, 0.2, 0.12) * 0.5)
    save("flask_throw", norm(whoosh, 0.55))
    glass = sum(sine(f, 0.4) * env(0.4, 0.001, 0.07) * a for f, a in [(2400, 0.4), (3100, 0.3), (4200, 0.25), (5200, 0.2)])
    save("flask_splash", norm(mix(glass, lp(noise(0.5), 3000) * env(0.5, 0.001, 0.12) * 0.5, lp(noise(0.7), 900) * env(0.7, 0.01, 0.3) * 0.5), 0.8))
    save("bell", norm(reverb(mix(bell_tone(392, 2.0), hp(noise(0.03), 2500) * env(0.03, 0.001, 0.008) * 0.4), 1.6, 0.35), 0.85))
    save("gong", norm(reverb(mix(bell_tone(110, 2.6, 1.6), sweep(90, 40, 0.8) * env(0.8, 0.001, 0.35) * 0.7), 1.8, 0.3), 0.9))
    heal = np.zeros(int(SR * 0.9))
    for i, n in enumerate([84, 88, 91, 96]):
        place(heal, i * 0.09, (sine(midi(n), 0.5) + 0.3 * sine(midi(n) * 2, 0.5)) * env(0.5, 0.004, 0.18) * 0.5)
    save("heal", norm(reverb(heal, 1.0, 0.35), 0.7))
    save("hit", norm(mix(lp(noise(0.12), 2500) * env(0.12, 0.001, 0.03) * 0.6, sweep(320, 110, 0.12) * env(0.12, 0.001, 0.04)), 0.6))
    wail = sweep(700, 180, 0.45) * (1 + 0.3 * np.sin(2 * np.pi * 14 * tt(0.45))) * env(0.45, 0.01, 0.22)
    save("die", norm(reverb(mix(sweep(320, 60, 0.4) * env(0.4, 0.001, 0.15) * 0.7, lp(noise(0.4), 1200) * env(0.4, 0.001, 0.2) * 0.35, wail * 0.3), 0.5, 0.25), 0.75))
    big = mix(sweep(130, 28, 1.4) * env(1.4, 0.002, 0.5), lp(noise(1.4), 500) * env(1.4, 0.002, 0.6) * 0.8, lp(noise(0.5), 3000) * env(0.5, 0.001, 0.1) * 0.6)
    save("die_big", norm(reverb(np.tanh(big * 1.5), 2.0, 0.35), 0.9))
    save("coin", norm(mix(sine(1568, 0.3) * env(0.3, 0.001, 0.08), np.pad(sine(2093, 0.3) * env(0.3, 0.001, 0.1), (int(SR * 0.055), 0)), sine(3136, 0.3) * env(0.3, 0.001, 0.05) * 0.2), 0.5))
    buy = np.zeros(int(SR * 0.6))
    for i, n in enumerate([79, 83, 86]):
        place(buy, i * 0.07, (sine(midi(n), 0.4) + 0.4 * sine(midi(n) * 2, 0.4)) * env(0.4, 0.002, 0.14))
    save("buy", norm(reverb(buy, 0.5, 0.2), 0.75))
    horn = mix(saw(196, 0.9), saw(294, 0.9), saw(392, 0.9) * 0.6)
    save("hire", norm(reverb(lp(horn, 1100) * swell(0.9, 0.06, 0.5), 1.0, 0.25), 0.8))
    star = np.zeros(int(SR * 0.9))
    for i, n in enumerate([76, 79, 83, 86, 91]):
        place(star, i * 0.06, sine(midi(n), 0.5) * env(0.5, 0.002, 0.2) * 0.6)
    save("star", norm(reverb(mix(star, hp(noise(0.9), 5000) * swell(0.9, 0.3, 0.5) * 0.08), 1.2, 0.35), 0.75))
    thump = mix(sweep(150, 42, 0.3) * env(0.3, 0.001, 0.1), lp(noise(0.3), 900) * env(0.3, 0.001, 0.12) * 0.6, hp(noise(0.1), 1500) * env(0.1, 0.001, 0.03) * 0.3)
    save("tower_hit", norm(np.tanh(thump * 1.4), 0.85))
    fall = mix(sweep(220, 30, 1.8) * env(1.8, 0.01, 0.8), lp(noise(1.8), 500) * env(1.8, 0.01, 0.9) * 0.6, sine(110, 1.8) * env(1.8, 0.05, 0.6) * 0.3, sine(130.8, 1.8) * env(1.8, 0.05, 0.6) * 0.3)
    save("tower_fall", norm(reverb(fall, 1.6, 0.3), 0.85))
    clear = np.zeros(int(SR * 1.5))
    for i, n in enumerate([72, 76, 79, 84]):
        place(clear, i * 0.11, (sine(midi(n), 0.9) + 0.35 * sine(midi(n) * 2, 0.9)) * env(0.9, 0.004, 0.4) * 0.6)
    for n in (72, 76, 79):
        place(clear, 0.45, sine(midi(n - 12), 1.0) * env(1.0, 0.05, 0.5) * 0.25)
    save("wave_clear", norm(reverb(clear, 1.3, 0.35), 0.85))
    save("wave_start", norm(reverb(lp(saw(146.8, 1.4) + 0.5 * saw(220, 1.4), 700) * swell(1.4, 0.2, 0.9), 1.2, 0.3), 0.7))
    rumble = lp(noise(3.0), 200) * swell(3.0, 1.6, 1.2)
    growl = np.tanh(3 * (saw(58, 3.0) + 0.7 * saw(82.4, 3.0))) * swell(3.0, 1.2, 1.4)
    save("boss_intro", norm(reverb(mix(rumble * 3, lp(growl, 600) * 0.5, sweep(40, 25, 3.0) * swell(3.0, 0.4, 2.0)), 2.2, 0.35), 0.95))
    rise = mix(sweep(200, 1000, 1.4) * swell(1.4, 1.2, 0.2), hp(noise(1.4), 2500) * swell(1.4, 1.2, 0.1) * 0.4, np.pad(sweep(120, 30, 0.8) * env(0.8, 0.001, 0.3), (int(SR * 1.3), 0)))
    save("boss_phase", norm(reverb(np.tanh(rise), 1.4, 0.3), 0.9))
    sparkle = np.zeros(int(SR * 1.0))
    for _ in range(40):
        place(sparkle, rng.uniform(0.2, 0.95), hp(noise(0.03), 4000) * env(0.03, 0.001, 0.008) * 0.5)
    whistle = sweep(900, 2600, 0.5) * (1 + 0.1 * np.sin(2 * np.pi * 9 * tt(0.5))) * swell(0.5, 0.15, 0.25)
    save("skill_flare", norm(reverb(mix(whistle * 0.6, sparkle), 0.7, 0.25), 0.8))
    frost = np.zeros(int(SR * 1.4))
    for i, f in enumerate([2093, 2637, 3136, 4186, 3520]):
        place(frost, i * 0.07, sine(f, 1.0) * env(1.0, 0.002, 0.45) * 0.4)
    save("skill_frost", norm(reverb(mix(frost, hp(noise(1.4), 6000) * swell(1.4, 0.2, 1.0) * 0.1), 1.4, 0.4), 0.8))
    crackle = hp(noise(0.7), 3500) * (rng.uniform(0, 1, int(SR * 0.7)) > 0.93) * np.linspace(0.6, 1.0, int(SR * 0.7))
    save("skill_keg_fuse", norm(mix(hp(noise(0.7), 4500) * 0.25, crackle), 0.6))
    boom = mix(sweep(120, 26, 1.2) * env(1.2, 0.001, 0.4), lp(noise(1.2), 1500) * env(1.2, 0.001, 0.4) * 0.9, lp(noise(1.4), 300) * env(1.4, 0.005, 0.8))
    save("skill_keg_boom", norm(reverb(np.tanh(boom * 1.6), 1.8, 0.3), 0.95))
    save("skill_dawn", norm(reverb(mix(lp(sum(saw(f, 2.6) * 0.5 for f in (220, 329.6, 440, 523.3, 659.3)), 2200) * swell(2.6, 1.4, 1.0), sweep(300, 2200, 1.6) * swell(1.6, 1.3, 0.3) * 0.4, hp(noise(2.6), 5000) * swell(2.6, 1.4, 1.0) * 0.08), 1.8, 0.4), 0.9))
    wind = mix(lp(noise(0.7), 1200) * swell(0.7, 0.25, 0.4), lp(noise(0.7), 4000) * swell(0.7, 0.35, 0.3) * 0.4)
    arp = np.zeros(int(SR * 0.7))
    for i, n in enumerate([72, 76, 79, 84]):
        place(arp, i * 0.07, sine(midi(n), 0.4) * env(0.4, 0.002, 0.15) * 0.4)
    save("skill_wind", norm(reverb(mix(wind * 0.5, arp), 0.6, 0.25), 0.75))
    fire = lp(noise(1.0), 1500) * swell(1.0, 0.3, 0.6) * 0.7
    pops = hp(noise(1.0), 2500) * (rng.uniform(0, 1, int(SR * 1.0)) > 0.96) * 0.8
    save("skill_wall", norm(mix(fire, pops, lp(noise(1.0), 400) * swell(1.0, 0.2, 0.7) * 0.6), 0.75))
    fan = np.zeros(int(SR * 1.2))
    for i, n in enumerate([74, 77, 81, 86]):
        place(fan, i * 0.13, (sine(midi(n), 0.7) + 0.4 * sine(midi(n) * 2, 0.7)) * env(0.7, 0.004, 0.3) * 0.5)
    save("unlock", norm(reverb(fan, 1.2, 0.35), 0.8))
    rise_up = sweep(120, 280, 0.9) * (1 + 0.5 * np.sin(2 * np.pi * 7 * tt(0.9))) * swell(0.9, 0.5, 0.35)
    save("revive", norm(reverb(mix(rise_up, hp(noise(0.9), 3000) * swell(0.9, 0.5, 0.3) * 0.08), 1.2, 0.4), 0.7))
    save("click", norm(sine(1400, 0.04) * env(0.04, 0.001, 0.012), 0.5))


# ----------------------------------------------------------------------------- music
def music_night() -> np.ndarray:
    """~41 s ambient loop: A minor, slow pads, a music-box melody, a low heartbeat and wind."""
    bpm = 70
    beat = 60 / bpm
    bars = 12
    d = bars * 4 * beat
    n = int(SR * d)
    buf = np.zeros(n)
    chords = [(45, [57, 60, 64]), (41, [53, 57, 60]), (38, [50, 57, 62]), (40, [52, 56, 59])]  # Am F Dm E
    # Drone and pads: each chord lasts two bars and overlaps the next.
    place(buf, 0, np.tile(sine(midi(33), d / 4) * 0.22 + sine(midi(40), d / 4) * 0.08, 4)[:n])
    for i in range(bars // 2):
        root, tones = chords[i % 4]
        cd = 2 * 4 * beat
        pad = np.zeros(int(SR * (cd + 1.5)))
        for tone in tones:
            for det in (-0.004, 0, 0.004):
                pad += saw(midi(tone), cd + 1.5, det) * 0.12
        pad = lp(pad, 900) * swell(cd + 1.5, 1.6, 1.6)
        place(buf, i * cd - 0.4, pad, wrap=True)
        place(buf, i * cd, sine(midi(root), cd) * swell(cd, 0.4, 0.8) * 0.28, wrap=True)
    # Music-box melody: arpeggiated chord tones on eighth notes with gaps.
    box = np.zeros(n)
    for bar in range(bars):
        _, tones = chords[(bar // 2) % 4]
        pool = [t + 12 for t in tones] + [tones[0] + 24, tones[2] + 12]
        for step in range(8):
            if rng.random() < 0.55:
                note = pool[int(rng.integers(0, len(pool)))] + (12 if step == 0 and bar % 4 == 0 else 0)
                f = midi(note)
                tone = (sine(f, 1.4) + 0.35 * sine(f * 2.01, 1.4) + 0.12 * sine(f * 3.99, 1.4)) * env(1.4, 0.002, 0.5)
                place(box, (bar * 4 + step * 0.5) * beat, tone * 0.22, wrap=True)
    buf += reverb(box, 2.2, 0.55, circular=True)
    # Soft heartbeat on beats 1 and 1.75 of each bar.
    for bar in range(bars):
        for off, g in ((0.0, 0.5), (0.75, 0.3)):
            hb = sweep(95, 38, 0.3) * env(0.3, 0.003, 0.09) * g
            place(buf, (bar * 4 + off) * beat, hb, wrap=True)
    # Wind: filtered noise breathing slowly.
    wind = bp(noise(d), 200, 1800) * (0.5 + 0.5 * np.sin(2 * np.pi * np.arange(n) / SR / (d / 3)))
    buf += wind * 0.12
    return buf


def music_boss() -> np.ndarray:
    """~32 s driving boss loop: pulsing bass, brass stabs, toms and a tense pad."""
    bpm = 120
    beat = 60 / bpm
    bars = 16
    d = bars * 4 * beat
    n = int(SR * d)
    buf = np.zeros(n)
    roots = [33, 33, 29, 31]  # A1 A1 F1 G1 per bar, repeating
    for bar in range(bars):
        root = roots[bar % 4]
        for step in range(8):  # driving eighth-note bass
            f = midi(root + (12 if step in (3, 7) else 0))
            note = lp(saw(f, 0.28), 500) * env(0.28, 0.004, 0.12) * 0.55
            place(buf, (bar * 4 + step * 0.5) * beat, note, wrap=True)
        # Toms: strong on 1, syncopated on 2.5 and 3.
        for off, g, f0 in ((0, 1.0, 110), (2.5, 0.7, 95), (3, 0.8, 80)):
            tom = sweep(f0 * 1.6, f0 * 0.6, 0.35) * env(0.35, 0.002, 0.14)
            click = lp(noise(0.1), 1500) * env(0.1, 0.001, 0.03) * 0.3
            tom[: len(click)] += click  # stick click sits at the head of the hit
            tom *= g * 0.7
            place(buf, (bar * 4 + off) * beat, tom, wrap=True)
        for step in range(16):  # tick hats
            hat = hp(noise(0.04), 6000) * env(0.04, 0.001, 0.01) * (0.18 if step % 2 == 0 else 0.1)
            place(buf, (bar * 4 + step * 0.25) * beat, hat, wrap=True)
        if bar % 4 == 0:  # brass stab motif at the head of every phrase
            for off, semi in ((0, 0), (1.5, 3), (2.5, 6), (3.25, 5)):
                f = midi(57 + semi)
                stab = np.tanh(2 * lp(saw(f, 0.6) + 0.6 * saw(f * 1.498, 0.6), 1800)) * swell(0.6, 0.03, 0.35) * 0.3
                place(buf, (bar * 4 + off) * beat, stab, wrap=True)
    # Dissonant pad: A minor with a flat second pressing on it, swelling over 8 bars.
    for half in range(2):
        cd = 8 * 4 * beat
        pad = np.zeros(int(SR * cd))
        for tone in (57, 60, 64, 58):
            for det in (-0.006, 0.006):
                pad += saw(midi(tone), cd, det) * 0.07
        place(buf, half * cd, lp(pad, 1400) * swell(cd, cd * 0.5, cd * 0.4), wrap=True)
    return reverb(buf, 1.4, 0.18, circular=True)


def make_music() -> None:
    print("music")
    save("music_night", norm(music_night(), 0.85), formats=("ogg", "mp3"), bitrate="80k")
    save("music_boss", norm(music_boss(), 0.85), formats=("ogg", "mp3"), bitrate="80k")


if __name__ == "__main__":
    make_sfx()
    make_music()
    total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
    print(f"done: {len(os.listdir(OUT))} files, {total / 1024:.0f} KiB in {os.path.abspath(OUT)}")
