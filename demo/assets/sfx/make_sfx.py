#!/usr/bin/env python3
"""
Job-site sound effects for the TimeClock demo videos, synthesised entirely in code (no samples
or recordings), so they are royalty-free and owned outright. Writes 48 kHz stereo WAVs next to
this file; scripts/demo-record.ts runs it automatically when a file is missing.

  punch.wav    a time-clock card stamp: a soft mechanical "ka-chunk" with a short metal ring
  beep.wav     one soft keypad beep (kiosk PIN pad)
  chime.wav    a two-note rising chime for confirmations ("saved", "approved")
  whoosh.wav   a short, soft air whoosh for transitions
  rumble.wav   a distant site: a diesel idling and swelling, panned slowly, for the opening slides
  whistle.wav  an end-of-shift horn: two soft, low notes, for the closing slides

Tuned to sit softly under music and voice: soft attacks (no clicks), highs rolled off, a short
room reverb so sounds bloom and fade instead of cutting through.

Only numpy is needed:  python3 make_sfx.py
"""
import wave
from pathlib import Path

import numpy as np

SR = 48000
HERE = Path(__file__).resolve().parent
rng = np.random.default_rng(7)


def write(name, left, right=None, peak=0.8):
    right = left if right is None else right
    st = np.stack([left, right], axis=1)
    st = st / (np.max(np.abs(st)) or 1.0) * peak
    data = (st * 32767).astype("<i2")
    with wave.open(str(HERE / f"{name}.wav"), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(f"  {name}.wav  {len(left) / SR:.1f}s")


def smoothstep(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def fft_filter(x, lo=None, hi=None, order=2):
    """Gentle (Butterworth-shaped) high-pass / low-pass, applied in the frequency domain."""
    n = len(x)
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if hi:
        g /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(spec * g, n)


def shaped_noise(n, cutoff_fn, block=4096):
    """Brown-ish noise whose low-pass cutoff (Hz) follows cutoff_fn(t). Long, half-overlapped
    Hann blocks keep the colour changing smoothly, with no audible steps."""
    hop = block // 2
    win = np.hanning(block)
    out = np.zeros(n + block)
    freqs = np.fft.rfftfreq(block, 1 / SR)
    tilt = 1 / np.maximum(freqs, 25) ** 0.75          # warmer than pink
    for start in range(0, n, hop):
        lo, hi = cutoff_fn(start / SR)
        spec = np.fft.rfft(rng.standard_normal(block) * win)
        mask = tilt / np.sqrt(1 + (freqs / max(hi, 30)) ** 6) * (1 - 1 / (1 + (freqs / max(lo, 1)) ** 2))
        out[start:start + block] += np.fft.irfft(spec * mask, block) * win
    out = out[:n]
    return out / (np.std(out) + 1e-9)


def reverb(x, seconds=1.1, mix=0.28, damp=2500):
    """A soft room reverb: convolution with a decaying, darkened noise tail."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = fft_filter(rng.standard_normal(n), hi=damp) * np.exp(-t / (seconds / 5))
    ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))   # pre-delay fade-in
    ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
    L = len(x) + n
    wet = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)[: len(x) + n]
    dry = np.concatenate([x, np.zeros(n)])
    wet *= np.max(np.abs(dry)) / (np.max(np.abs(wet)) + 1e-9)
    return dry * (1 - mix) + wet * mix


def bell(freq, dur, decay, overtones=((2.0, 0.10), (3.0, 0.03))):
    """A soft, round chime tone: mostly the fundamental, a whisper of overtones."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * freq * t) * np.exp(-t / decay)
    for k, a in overtones:
        sig += a * np.sin(2 * np.pi * freq * k * t) * np.exp(-t / (decay * 0.45))
    attack = smoothstep(t / 0.018)                      # 18 ms: no click
    tail = smoothstep((dur - t) / 0.25)                 # never cut off abruptly
    return sig * attack * tail


def place(buf, sig, at):
    s = int(at * SR)
    buf[s:s + len(sig)] += sig[: len(buf) - s]


def ding(notes, length, decay, verb=1.1, mix=0.3, lp=3500, width=0.004):
    buf = np.zeros(int(length * SR))
    for freq, at in notes:
        place(buf, bell(freq, length - at, decay), at)
    buf = fft_filter(buf, lo=120, hi=lp)
    buf = reverb(buf, seconds=verb, mix=mix)
    return buf, np.roll(buf, int(width * SR))


def stamp():
    """Card stamp: a low thump, a dull mechanical click a beat later, and a short metal ring."""
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    buf = np.zeros(n)
    # "ka": the lever going down — a short filtered noise tick.
    tick = fft_filter(rng.standard_normal(int(0.03 * SR)), lo=400, hi=2500) * np.hanning(int(0.03 * SR))
    place(buf, 0.35 * tick / (np.max(np.abs(tick)) + 1e-9), 0.0)
    # "chunk": the stamp landing — a pitched-down thump plus a darker noise burst.
    m = int(0.25 * SR)
    tt = np.arange(m) / SR
    thump = np.sin(2 * np.pi * (95 - 40 * tt / 0.25) * tt) * np.exp(-tt / 0.06) * smoothstep(tt / 0.004)
    burst = fft_filter(rng.standard_normal(m), lo=150, hi=1800) * np.exp(-tt / 0.025)
    burst /= np.max(np.abs(burst)) + 1e-9
    place(buf, thump + 0.45 * burst, 0.09)
    # A short metal ring from the clock's housing.
    ring_ = bell(1320.0, 1.0, 0.12, overtones=((2.76, 0.15), (5.4, 0.04)))
    place(buf, 0.10 * ring_, 0.095)
    buf = fft_filter(buf, lo=40, hi=6000)
    buf = reverb(buf, seconds=0.6, mix=0.18, damp=3000)
    return buf, np.roll(buf, int(0.003 * SR))


def rumble(dur=8.0):
    """A distant diesel idling: low noise with a slow engine throb, swelling in and out."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = smoothstep(t / 2.5) * smoothstep((dur - t) / 3.0)
    base = shaped_noise(n, lambda tt: (30, 180 + 140 * smoothstep(tt / 3)))
    throb = 0.75 + 0.25 * np.sin(2 * np.pi * 9.5 * t)          # cylinders firing
    tone = 0.35 * np.sin(2 * np.pi * 47 * t) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.3 * t))
    sig = fft_filter((base * throb + tone) * env, lo=25, hi=900)
    pan = -0.4 + 0.8 * smoothstep(t / dur)
    return sig * np.sqrt(0.5 * (1 - pan)), sig * np.sqrt(0.5 * (1 + pan))


def horn(notes, length):
    """A soft, low air horn: a few harmonics with a slow swell, no blare."""
    n = int(length * SR)
    buf = np.zeros(n)
    for freq, at, dur in notes:
        m = int(dur * SR)
        tt = np.arange(m) / SR
        tone = sum(a * np.sin(2 * np.pi * freq * k * tt) for k, a in ((1, 1.0), (2, 0.35), (3, 0.15), (4, 0.06)))
        tone *= smoothstep(tt / 0.12) * smoothstep((dur - tt) / 0.35)
        place(buf, tone, at)
    buf = fft_filter(buf, lo=80, hi=2200)
    buf = reverb(buf, seconds=1.6, mix=0.35, damp=1800)
    return buf, np.roll(buf, int(0.006 * SR))


def main():
    print("Writing job-site sound effects:")
    write("punch", *stamp(), peak=0.75)
    # Keypad beep: one short, soft tone (about E6), dry.
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    b = np.sin(2 * np.pi * 1318.5 * t) * smoothstep(t / 0.01) * smoothstep((0.22 - t) / 0.08)
    write("beep", fft_filter(b, hi=3000), peak=0.45)
    # Confirmation chime: a rising fourth (C6 → F6), soft and blooming.
    write("chime", *ding([(1046.5, 0.0), (1396.9, 0.16)], 2.4, decay=0.4, mix=0.3), peak=0.65)
    l, r = rumble()
    write("rumble", l, r, peak=0.7)
    # End-of-shift horn: two low notes (A3, then F3), the second longer.
    write("whistle", *horn([(220.0, 0.0, 0.55), (174.6, 0.7, 1.3)], 3.6), peak=0.6)

    # Whoosh: a soft, airy swell, panned across, highs rolled off.
    n = int(1.3 * SR)
    t = np.arange(n) / SR
    w = shaped_noise(n, lambda tt: (200 + 500 * smoothstep(tt / 0.7), 900 + 1600 * smoothstep(tt / 0.7)))
    w *= np.sin(np.pi * np.clip(t / 1.3, 0, 1)) ** 3
    pan = -0.5 + 1.0 * smoothstep(t / 1.3)
    write("whoosh", w * np.sqrt(0.5 * (1 - pan)), w * np.sqrt(0.5 * (1 + pan)), peak=0.55)


if __name__ == "__main__":
    main()
