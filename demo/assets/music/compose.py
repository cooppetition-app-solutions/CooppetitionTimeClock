#!/usr/bin/env python3
"""
"Wanderlust" — an original, adaptive score for the Trakkables Travel demo videos.

Generated entirely in code (no samples), so it is royalty-free and owned outright. It is composed
afresh for every edit (the full videos and each section snippet) from a cue list that
scripts/demo-record.ts writes: one cue per scene with its start, end and mood. The music follows
the moods bar by bar, so it is calm at times and exciting at others, with the same bright,
sunny feel of setting off on a trip throughout:

  calm    warm pads, a gentle kalimba arpeggio, a soft glockenspiel, a light shaker
  lift    + bass, a light beat, ukulele strums and the whistled travel theme
  excite  + four-on-the-floor kick, claps, open hats, pumping bass, the theme doubled,
          a riser and cymbal crash on the way in

112 BPM, D major (I–V–vi–IV, and I–vi–IV–V when calm). Only numpy is needed.

  python3 compose.py --cues cues.json --out score.wav
  python3 compose.py --demo --out demo.wav          # 90 s that walks through all three moods

cues.json: {"duration": seconds, "cues": [{"start": s, "end": s, "mood": "calm|lift|excite"}, ...]}
"""
import argparse
import json
import wave
from functools import lru_cache

import numpy as np

SR = 44100
BPM = 112
BEAT = 60 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(23)

# Chords in D major: (bass midi, [chord tones midi])
CHORDS = {
    "I": (38, [62, 66, 69]), "V": (45, [61, 64, 69]), "vi": (47, [62, 66, 71]),
    "IV": (43, [62, 67, 71]), "ii": (40, [64, 67, 71]),
}
PROG = {"calm": ["I", "vi", "IV", "V"], "lift": ["I", "V", "vi", "IV"], "excite": ["I", "V", "vi", "IV"]}

# The whistled travel theme, 4 bars over I–V–vi–IV: (beat, midi, beats). Two endings alternate.
THEME = [
    [(0, 78, 1), (1, 81, 1), (2, 86, 1.5), (3.5, 83, 0.5)],
    [(0, 85, 1), (1, 81, 0.5), (1.5, 83, 0.5), (2, 85, 1), (3, 88, 1)],
    [(0, 86, 1.5), (1.5, 83, 0.5), (2, 78, 1), (3, 81, 1)],
    [(0, 83, 1), (1, 81, 1), (2, 79, 0.5), (2.5, 78, 0.5), (3, 76, 1)],
]
THEME_END_B = [(0, 79, 0.5), (0.5, 81, 0.5), (1, 83, 1), (2, 86, 2)]


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# ------------------------------------------------------------------ instruments (cached)
def _t(dur):
    return np.arange(int(dur * SR)) / SR


@lru_cache(maxsize=None)
def pad(m, dur):
    t = _t(dur)
    f = hz(m)
    sig = np.zeros_like(t)
    for det in (-0.0018, 0.0, 0.0021):
        for h in range(1, 7):
            sig += (1 / h ** 1.4) * np.sin(2 * np.pi * f * (1 + det) * h * t + h * 0.7)
    env = np.clip(t / 0.45, 0, 1) * np.clip((dur - t) / 0.5, 0, 1)
    return sig * env * 0.18


@lru_cache(maxsize=None)
def kalimba(m, dur=0.9):
    t = _t(dur)
    f = hz(m)
    sig = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.35) + 0.35 * np.sin(2 * np.pi * f * 3.02 * t) * np.exp(-t / 0.08) \
        + 0.12 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t / 0.04)
    return sig * np.clip(t / 0.002, 0, 1)


@lru_cache(maxsize=None)
def glock(m, dur=1.6):
    t = _t(dur)
    f = hz(m)
    sig = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1 + k) / 0.9) for k, a in ((1, 1), (2.76, 0.3), (5.4, 0.12), (8.9, 0.05)))
    return sig * np.clip(t / 0.002, 0, 1)


@lru_cache(maxsize=None)
def pluck(m, dur=0.7):
    """Ukulele-ish nylon pluck."""
    t = _t(dur)
    f = hz(m)
    sig = sum((1 / h) * np.sin(2 * np.pi * f * h * t + 0.2 * h) * np.exp(-t * (3 + 2.2 * h)) for h in range(1, 9))
    return sig * np.clip(t / 0.003, 0, 1)


@lru_cache(maxsize=None)
def bass(m, dur):
    t = _t(dur)
    f = hz(m)
    sig = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) + 0.1 * np.sin(2 * np.pi * 3 * f * t)
    env = np.clip(t / 0.01, 0, 1) * np.exp(-t / max(dur * 1.5, 0.2)) * np.clip((dur - t) / 0.05, 0, 1)
    return sig * env


@lru_cache(maxsize=None)
def whistle(m, dur):
    t = _t(dur + 0.12)
    f = hz(m)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.15) / 0.2, 0, 1)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    sig = np.sin(ph) + 0.12 * np.sin(2 * ph) + 0.04 * np.sin(3 * ph)
    breath = rng.standard_normal(len(t)) * 0.02
    env = np.clip(t / 0.03, 0, 1) * np.clip((dur + 0.12 - t) / 0.12, 0, 1)
    return (sig + breath) * env


@lru_cache(maxsize=None)
def kick():
    t = _t(0.42)
    f = 46 + 95 * np.exp(-t / 0.035)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.16) + 0.15 * np.exp(-t / 0.004) * rng.standard_normal(len(t))


def _band_noise(n, lo, hi):
    spec = np.fft.rfft(rng.standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    spec[(fr < lo) | (fr > hi)] = 0
    x = np.fft.irfft(spec, n)
    return x / (np.std(x) + 1e-9)


@lru_cache(maxsize=None)
def clap():
    t = _t(0.35)
    nz = _band_noise(len(t), 900, 6000)
    env = sum(np.exp(-np.maximum(t - d, 0) / 0.012) * (t >= d) for d in (0, 0.011, 0.022)) * 0.6 + np.exp(-np.maximum(t - 0.03, 0) / 0.09) * (t >= 0.03)
    return nz * env * 0.5


@lru_cache(maxsize=None)
def hat(open_=False):
    t = _t(0.35 if open_ else 0.08)
    return _band_noise(len(t), 6500, 16000) * np.exp(-t / (0.12 if open_ else 0.02)) * 0.4


@lru_cache(maxsize=None)
def shaker():
    t = _t(0.12)
    env = np.clip(t / 0.02, 0, 1) * np.exp(-t / 0.035)
    return _band_noise(len(t), 4000, 12000) * env * 0.35


@lru_cache(maxsize=None)
def snare():
    t = _t(0.3)
    return (0.5 * np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.05) + _band_noise(len(t), 1500, 9000) * 0.45 * np.exp(-t / 0.09))


@lru_cache(maxsize=None)
def crash():
    t = _t(3.0)
    return _band_noise(len(t), 3000, 15000) * np.exp(-t / 0.9) * 0.5 * np.clip(t / 0.003, 0, 1)


@lru_cache(maxsize=None)
def riser(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    blocks = 16
    for k in range(blocks):  # brighten in steps
        a, b = k * n // blocks, (k + 1) * n // blocks
        x[a:b] = _band_noise(b - a, 500 + 400 * k, 2000 + 900 * k)
    return x * (t / dur) ** 2.2 * 0.35


# ------------------------------------------------------------------ arrangement
class Mix:
    def __init__(self, seconds):
        self.n = int(seconds * SR)
        self.L = np.zeros(self.n)
        self.R = np.zeros(self.n)

    def add(self, sig, at, gain=1.0, pan=0.0):
        s = int(round(at * SR))
        if s >= self.n or gain == 0:
            return
        if s < 0:
            sig, s = sig[-s:], 0
        sig = sig[: self.n - s]
        self.L[s:s + len(sig)] += sig * gain * np.sqrt(0.5 * (1 - pan))
        self.R[s:s + len(sig)] += sig * gain * np.sqrt(0.5 * (1 + pan))


def mood_at(cues, t, default="calm"):
    for c in cues:
        if c["start"] <= t < c["end"]:
            return c["mood"]
    return cues[-1]["mood"] if cues and t >= cues[-1]["end"] else default


def compose(duration, cues):
    total = duration + 3.5
    mix = Mix(total)
    nbars = int(np.ceil(total / BAR))
    moods = [mood_at(cues, b * BAR + 0.35 * BAR) for b in range(nbars)]
    last_bar = max(0, int((duration - 0.5) // BAR))
    theme_cycle = 0

    for b in range(nbars):
        t0 = b * BAR
        mood = moods[b]
        prev = moods[b - 1] if b else None
        nxt = moods[b + 1] if b + 1 < nbars else mood
        name = PROG[mood][b % 4]
        if b >= last_bar:
            name = "I"
        root, tones = CHORDS[name]
        energy = {"calm": 0, "lift": 1, "excite": 2}[mood]

        # --- pads (always): long, warm, a little wider when exciting
        for i, m in enumerate(tones):
            mix.add(pad(m, BAR + 0.5), t0, gain=[0.85, 0.55, 0.6][energy] * 0.5, pan=(-0.45, 0.0, 0.45)[i])
        mix.add(pad(root + 12, BAR + 0.5), t0, gain=0.22)

        # --- kalimba arpeggio, 8ths: up and down the chord
        arp = [tones[0], tones[1], tones[2], tones[0] + 12, tones[2], tones[1], tones[2], tones[0] + 12]
        for k, m in enumerate(arp):
            g = [0.30, 0.17, 0.11][energy] * (1.1 if k % 2 == 0 else 0.8)
            mix.add(kalimba(m + 12), t0 + k * BEAT / 2, gain=g, pan=0.35 if k % 2 else -0.2)

        # --- glockenspiel sparkle (calm): a chord tone on beats 1 and 3
        if energy == 0:
            for beat in (0, 2):
                m = tones[(b + beat) % 3] + 24
                mix.add(glock(m), t0 + beat * BEAT, gain=0.16, pan=0.5 if beat else -0.5)

        # --- shaker
        for k in range(8 if energy == 0 else 16):
            step = BEAT / 2 if energy == 0 else BEAT / 4
            accent = 1.0 if (k % 2 == 1) else 0.55
            mix.add(shaker(), t0 + k * step, gain=[0.14, 0.12, 0.13][energy] * accent, pan=0.4)

        if energy >= 1:
            # --- bass
            if energy == 1:
                mix.add(bass(root, BEAT * 1.4), t0, gain=0.42)
                mix.add(bass(root, BEAT * 0.9), t0 + 2 * BEAT, gain=0.36)
                mix.add(bass(root + 12, BEAT * 0.4), t0 + 3.5 * BEAT, gain=0.22)
            else:
                for k in range(8):
                    mix.add(bass(root + (12 if k % 2 else 0), BEAT * 0.45), t0 + k * BEAT / 2, gain=0.36)
            # --- beat
            kicks = (0, 2, 2.5) if energy == 1 else (0, 1, 2, 3)
            for k in kicks:
                mix.add(kick(), t0 + k * BEAT, gain=0.55 if energy == 1 else 0.7)
            for k in (1, 3):
                mix.add(clap(), t0 + k * BEAT, gain=0.32 if energy == 1 else 0.42, pan=-0.1)
                if energy == 2:
                    mix.add(snare(), t0 + k * BEAT, gain=0.22)
            if energy == 2:
                for k in range(4):
                    mix.add(hat(True), t0 + (k + 0.5) * BEAT, gain=0.16, pan=0.3)
            # --- ukulele strums: D . D U . U D U
            for pos, down in ((0, 1), (1, 1), (1.5, 0), (2.5, 0), (3, 1), (3.5, 0)):
                order = tones if down else tones[::-1]
                for j, m in enumerate(order):
                    mix.add(pluck(m), t0 + pos * BEAT + j * 0.011, gain=(0.16 if down else 0.11) * (1.15 if energy == 2 else 1), pan=-0.35)
            # --- the whistled theme (lift + excite), in 4-bar phrases
            phrase = THEME[b % 4]
            if b % 4 == 3 and theme_cycle % 2 == 1:
                phrase = THEME_END_B
            if name == PROG[mood][b % 4]:  # not on the final resolved bar
                for beat, m, length in phrase:
                    mix.add(whistle(m, length * BEAT * 0.95), t0 + beat * BEAT, gain=0.16 if energy == 1 else 0.19, pan=0.15)
                    if energy == 2:  # doubled an octave down on a pluck for sparkle
                        mix.add(pluck(m - 12, 0.5), t0 + beat * BEAT, gain=0.12, pan=-0.15)
            if b % 4 == 3:
                theme_cycle += 1

        # --- transitions: riser + snare roll into an exciting section, crash on arrival
        if nxt == "excite" and mood != "excite":
            mix.add(riser(BAR), t0, gain=0.9)
            for k in range(8):
                mix.add(snare(), t0 + 2 * BEAT + k * BEAT / 4, gain=0.05 + 0.03 * k)
        if mood == "excite" and prev != "excite":
            mix.add(crash(), t0, gain=0.55)
        if mood != "calm" and prev == "calm" and nxt != "excite":
            mix.add(crash(), t0, gain=0.25)

    # Final resolution: a ringing D major with a glockenspiel on top.
    tf = last_bar * BAR + BAR
    for i, m in enumerate([62, 66, 69, 74]):
        mix.add(pad(m, 3.2), tf, gain=0.3, pan=(-0.4, -0.1, 0.2, 0.45)[i])
    mix.add(glock(86, 2.5), tf, gain=0.18)
    mix.add(bass(38, 2.0), tf, gain=0.4)
    mix.add(crash(), tf, gain=0.3)

    # Gentle bus: soft-clip, then normalise.
    st = np.stack([mix.L, mix.R], axis=1)
    st = np.tanh(st * 1.2) / np.tanh(1.2)
    st = st / (np.max(np.abs(st)) or 1) * 0.9
    return st


def write_wav(path, st):
    data = (st * 32767).astype("<i2")
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cues")
    ap.add_argument("--out", required=True)
    ap.add_argument("--demo", action="store_true")
    a = ap.parse_args()
    if a.demo:
        spec = {"duration": 90, "cues": [
            {"start": 0, "end": 15, "mood": "excite"}, {"start": 15, "end": 35, "mood": "calm"},
            {"start": 35, "end": 55, "mood": "lift"}, {"start": 55, "end": 75, "mood": "calm"},
            {"start": 75, "end": 90, "mood": "excite"}]}
    else:
        spec = json.load(open(a.cues))
    st = compose(float(spec["duration"]), spec["cues"])
    write_wav(a.out, st)
    print(f"score → {a.out}  ({len(st) / SR:.1f}s, {len(spec['cues'])} cues)")


if __name__ == "__main__":
    main()
