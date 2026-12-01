"""Original background track, synthesised: mellow keys, bass, soft drums. 100 BPM."""
import sys, wave
import numpy as np
SR, BPM = 44100, 100
DUR = float(sys.argv[1]); OUT = sys.argv[2]
beat = 60 / BPM; N = int(DUR * SR); t_all = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[: N - i]; buf[i:i + len(sig)] += sig * gain

def keys(m, dur, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*2*f*t)*np.exp(-t*5) + 0.12*np.sin(2*np.pi*3*f*t)*np.exp(-t*8)
    s *= 1 + 0.004*np.sin(2*np.pi*4.5*t)
    env = np.minimum(1, t/0.008) * np.exp(-t*2.2) * np.minimum(1, (dur - t)/0.08).clip(0)
    return s * env * vel

def pad(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = sum(np.sin(2*np.pi*f*(1+d)*t + p) for d, p in ((0, 0), (0.004, 1.3), (-0.003, 2.1))) / 3
    env = np.minimum(1, t/0.5) * np.minimum(1, (dur - t)/0.6).clip(0)
    return s * env

def bass(m, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + 0.25*np.sin(2*np.pi*2*f*t)
    return s * np.minimum(1, t/0.01) * np.exp(-t*2.5) * np.minimum(1, (dur - t)/0.05).clip(0)

def kick():
    t = np.arange(int(0.28*SR)) / SR
    return np.sin(2*np.pi*(48*t + 40*(1-np.exp(-t*28))/28*2.2)) * np.exp(-t*13)

rng = np.random.default_rng(3)
def hat(length=0.05):
    n = int(length*SR); x = rng.standard_normal(n); x = np.diff(x, prepend=0)
    return x * np.exp(-np.arange(n)/SR*90)
def snare():
    n = int(0.16*SR); t = np.arange(n)/SR
    x = rng.standard_normal(n); x = np.convolve(x, np.ones(6)/6, 'same')
    return (x*0.8 + 0.4*np.sin(2*np.pi*190*t)) * np.exp(-t*24)

# Fmaj7  G6  Em7  Am7 (two beats per bar section, 4-beat bars)
PROG = [([53, 57, 60, 64], 41), ([55, 59, 62, 64], 43), ([52, 55, 59, 62], 40), ([57, 60, 64, 67], 45)]
ARP = [0, 2, 1, 3, 2, 1, 3, 2]
bars = int(DUR / (4*beat)) + 1
for b in range(bars):
    chord, root = PROG[b % 4]; t0 = b * 4 * beat
    for i, m in enumerate(chord):
        add(L, t0, pad(m + 12, 4*beat), 0.035 * (1.2 if i % 2 == 0 else 0.8))
        add(R, t0, pad(m + 12, 4*beat), 0.035 * (0.8 if i % 2 == 0 else 1.2))
    for i, m in enumerate(chord):                    # soft chord stab on 1
        s = keys(m + 12, 2.2*beat, 0.5); add(L, t0 + i*0.012, s, 0.10); add(R, t0 + i*0.012, s, 0.10)
    if b >= 1:                                        # arpeggio enters on bar 2
        for k, idx in enumerate(ARP):
            swing = 0.035 if k % 2 else 0
            s = keys(chord[idx] + 24, 0.9*beat, 0.7 + 0.3*(k % 4 == 0))
            pan = 0.35 + 0.3*((k % 3)/2)
            add(L, t0 + k*beat/2 + swing, s, 0.11*(1-pan)*2); add(R, t0 + k*beat/2 + swing, s, 0.11*pan*2)
    for k, (off, m, d) in enumerate(((0, root, 1.4), (1.5, root, 0.5), (2, root + 12, 0.9), (3, root + 7, 0.9))):
        s = bass(m, d*beat); add(L, t0 + off*beat, s, 0.30); add(R, t0 + off*beat, s, 0.30)
    if b >= 2:                                        # drums enter on bar 3
        for off in (0, 2, 2.75):
            add(L, t0 + off*beat, kick(), 0.42); add(R, t0 + off*beat, kick(), 0.42)
        for off in (1, 3):
            s = snare(); add(L, t0 + off*beat, s, 0.10); add(R, t0 + off*beat, s, 0.10)
        for k in range(8):
            s = hat(); g = 0.035 if k % 2 == 0 else 0.02
            add(L, t0 + k*beat/2 + (0.035 if k % 2 else 0), s, g*0.8); add(R, t0 + k*beat/2 + (0.035 if k % 2 else 0), s, g*1.2)

mix = np.stack([L, R], 1)
# gentle low-pass for warmth, simple stereo echo, fades, limiter
k = np.exp(-np.linspace(0, 4, 24)); k /= k.sum()
mix = np.stack([np.convolve(mix[:, c], k, 'same') for c in (0, 1)], 1)
d = int(0.375 * beat * 2 * SR)
echo = np.zeros_like(mix); echo[d:, 0] = mix[:-d, 1] * 0.22; echo[d:, 1] = mix[:-d, 0] * 0.22
mix += echo
fade = np.minimum(1, t_all / 0.6) * np.minimum(1, (DUR - t_all) / 2.4).clip(0)
mix *= fade[:, None]
mix = np.tanh(mix * 1.6) / np.tanh(1.6)
mix *= 0.5 / np.abs(mix).max()          # sits under the picture, not on top of it
with wave.open(OUT, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
