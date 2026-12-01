"""Original background track, synthesised: bright plucks, pumping bass, four-on-the-floor drums. 124 BPM.

    python3 generate.py <seconds> <out.wav>

Then encode it, for example:

    ffmpeg -i out.wav -c:a aac -b:a 192k cave-loop.m4a
"""
import sys, wave
import numpy as np

SR, BPM = 44100, 124
DUR = float(sys.argv[1]); OUT = sys.argv[2]
beat = 60 / BPM; N = int(DUR * SR); t_all = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
rng = np.random.default_rng(7)


def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i >= N:
        return
    sig = sig[: N - i]; buf[i:i + len(sig)] += sig * gain


def both(start, sig, gain, pan=0.5):
    add(L, start, sig, gain * (1 - pan) * 2); add(R, start, sig, gain * pan * 2)


def pluck(m, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.5*np.sin(2*np.pi*2*f*t)*np.exp(-t*9) + 0.25*np.sin(2*np.pi*3*f*t)*np.exp(-t*14)
    env = np.minimum(1, t/0.004) * np.exp(-t*7) * np.minimum(1, (dur - t)/0.03).clip(0)
    return s * env * vel


def pad(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = sum(np.sin(2*np.pi*f*(1+d)*t + p) for d, p in ((0, 0), (0.005, 1.3), (-0.004, 2.1))) / 3
    return s * np.minimum(1, t/0.3) * np.minimum(1, (dur - t)/0.3).clip(0)


def bass(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*2*f*t) + 0.12*np.sin(2*np.pi*3*f*t)
    return s * np.minimum(1, t/0.006) * np.exp(-t*5) * np.minimum(1, (dur - t)/0.02).clip(0)


def kick():
    t = np.arange(int(0.24*SR)) / SR
    return np.sin(2*np.pi*(50*t + 90*(1-np.exp(-t*32))/32)) * np.exp(-t*15)


def hat(length=0.04, decay=110):
    n = int(length*SR); x = np.diff(rng.standard_normal(n), prepend=0)
    return x * np.exp(-np.arange(n)/SR*decay)


def clap():
    n = int(0.18*SR); t = np.arange(n)/SR
    x = np.convolve(rng.standard_normal(n), np.ones(4)/4, 'same')
    bursts = sum(np.exp(-np.clip(t - d, 0, None)*60) * (t >= d) for d in (0, 0.011, 0.022))
    return x * bursts * np.exp(-t*14)


# C  G  Am  F (I–V–vi–IV), one bar each
PROG = [([60, 64, 67, 72], 36), ([59, 62, 67, 71], 43), ([60, 64, 69, 72], 45), ([60, 65, 69, 72], 41)]
ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 3, 2, 1, 2, 3, 2]
bars = int(DUR / (4*beat)) + 1
duck = np.ones(N)                                  # pads and keys dip under each kick
for b in range(bars):
    chord, root = PROG[b % 4]; t0 = b * 4 * beat
    for i, m in enumerate(chord):
        both(t0, pad(m, 4*beat), 0.028, 0.3 if i % 2 else 0.7)
    for k, idx in enumerate(ARP):                  # 16th-note plucks
        accent = 1.0 if k % 4 == 0 else 0.65
        both(t0 + k*beat/4, pluck(chord[idx] + 12, 0.45*beat, accent), 0.075, 0.3 + 0.4*((k % 4)/3))
    for k in range(8):                             # eighth-note bass, root and octave
        m = root + (12 if k % 4 == 3 else 0)
        both(t0 + k*beat/2, bass(m, 0.45*beat), 0.26 if k % 2 else 0.2)
    if b >= 1:                                     # drums after the first bar
        for k in range(4):
            both(t0 + k*beat, kick(), 0.5)
            i = int((t0 + k*beat) * SR); n = int(0.18*SR)
            if i < N:
                seg = duck[i:i+n]; seg *= 0.55 + 0.45*np.linspace(0, 1, len(seg))**0.6
        for off in (1, 3):
            both(t0 + off*beat, clap(), 0.16)
        for k in range(16):
            if k % 4 == 2:
                both(t0 + k*beat/4, hat(0.12, 30), 0.06, 0.6)     # open hat on the off-beat
            else:
                both(t0 + k*beat/4, hat(), 0.03 if k % 2 else 0.045, 0.4)
    if b % 4 == 3 and b >= 1:                      # a small fill into each new phrase
        for k in range(4):
            both(t0 + 3*beat + k*beat/4, clap(), 0.05 + 0.03*k)

mix = np.stack([L, R], 1)
mix *= duck[:, None]
d = int(0.75 * beat * SR)                          # dotted-eighth echo, crossed
echo = np.zeros_like(mix); echo[d:, 0] = mix[:-d, 1] * 0.16; echo[d:, 1] = mix[:-d, 0] * 0.16
mix += echo
fade = np.minimum(1, t_all / 0.3) * np.minimum(1, (DUR - t_all) / 2.4).clip(0)
mix *= fade[:, None]
mix = np.tanh(mix * 1.8) / np.tanh(1.8)
mix *= 0.5 / np.abs(mix).max()                     # sits under the picture, not on top of it
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
