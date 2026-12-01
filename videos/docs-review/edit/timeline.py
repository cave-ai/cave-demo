"""Timeline for the Docs review demo: which part of each raw take is used, how fast it plays,
and where the camera points. Times are seconds into each take; marks/*.txt name the moments."""
import subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

SITE = "assets"
W, H, FPS = 1920, 1080, 30
SW, SH, CSS = 2880, 1620, 2.0
WIN_W, WIN_H = 1568, 882
WIN_X, WIN_Y = (W - WIN_W) // 2, 44
OUTRO, XFADE = 2.6, 0.4


import re


def marks(name):
    out = {}
    for line in open(name):
        m = re.match(r"(.+?) ([0-9.]+)(?: (\d+) (\d+))?\s*$", line)
        out[m.group(1)] = float(m.group(2))
        if m.group(3):
            out[m.group(1) + "@"] = (int(m.group(3)), int(m.group(4)))
    return out


A, B, C = marks("marks/marksA.txt"), marks("marks/marksB.txt"), marks("marks/marksC.txt")
WIDE = (1.0, 720, 405)

def at(k):
    return C[k + "@"]

c_speed = [(0.6, 1.0), (C["c1"] + 0.8, 2.4), (C["docs"] + 0.6, 2.4)]
c_keys = [(0.6, *WIDE), (C["g1"] - 0.6, *WIDE), (C["g1"] + 0.4, 1.45, 800, 420), (C["c1"] + 1.4, 1.45, 800, 420),
          (C["docs"] - 0.4, *WIDE), (C["open_Claude Code"] - 1.0, *WIDE)]
# quick checks in Docs: Claude's draft, then Codex's
for who, zoom in [("Claude Code", 1.7), ("Codex", 1.45)]:
    o, a = C["open_" + who], C["apply_" + who]
    (ox, oy), (ax, ay) = at("open_" + who), at("apply_" + who)
    cy = min(max(oy, 330), 520)
    c_speed += [(o - 0.9, 1.5 if who == "Claude Code" else 2.2), (o + 0.5, 2.4), (a - 0.8, 1.2), (a + 0.4, 2.6)]
    c_keys += [(o - 0.4, 1.35, 1000, cy), (a - 1.0, 1.35, 1000, cy), (a - 0.5, zoom, ax - 160, ay + 80), (a + 0.3, zoom, ax - 160, ay + 80),
               (a + 1.0, 1.0, 720, 405)]
# Gemini's draft: the question on its comment in Docs, then Open in chat
(gx, gy), (qx, qy) = at("open_Gemini"), at("ask")
gcy = min(max((gy + qy) / 2, 330), 560)
c_speed += [(C["open_Gemini"] - 0.9, 1.6), (C["ask"] - 0.4, 1.2), (C["asked"] + 0.3, 1.6),
            (C["inchat"] - 0.8, 1.1), (C["inchat"] + 0.5, 2.2), (C["revised"] - 0.4, 1.0),
            (C["replied"] + 2.4, 1.6), (C["applied"] - 0.8, 1.0), (C["applied"] + 0.5, 2.4), (C["finaldoc"] + 0.5, 1.4)]
ax, ay = at("applied")
c_keys += [(C["open_Gemini"] - 0.6, 1.3, 1040, gcy), (C["ask"] - 0.2, 1.45, 1080, gcy), (C["inchat"] - 0.2, 1.45, 1080, gcy),
           (C["inchat"] + 1.2, 1.22, 730, 330), (C["applied"] - 1.4, 1.22, 730, 330),
           (C["applied"] - 0.6, 1.6, ax + 120, ay + 40), (C["applied"] + 0.5, 1.6, ax + 120, ay + 40),
           (C["finaldoc"] - 0.2, *WIDE), (C["end"], 1.0, 720, 405)]

CLIPS = [
    dict(
        file="takes/a.mp4", start=0.7, end=A["sent"] + 1.5, chapter="Chat",
        speed=[(0.7, 1.0), (A["l1"] + 0.3, 1.6), (A["focus"] - 0.3, 1.0), (A["typed"], 2.0), (A["sent"] + 0.2, 1.4)],
        keys=[(0.7, *WIDE), (A["l1"] + 0.1, *WIDE), (A["l1"] + 1.2, 1.4, 800, 260), (A["l3"] + 0.8, 1.4, 800, 260),
              (A["focus"] - 0.1, 1.3, 840, 470), (A["sent"] + 1.4, 1.3, 840, 470)],
        captions=[],
    ),
    dict(
        file="takes/b.mp4", start=0.5, end=B["done"] + 2.4, chapter="Claude Code",
        speed=[(0.5, 1.6), (B["sent"], 4.2), (B["draft"] - 1.0, 3.0), (B["done"] - 0.3, 1.0)],
        keys=[(0.5, *WIDE)], captions=[],
    ),
    dict(
        file="takes/c.mp4", start=0.6, end=C["end"] - 0.2, chapter="Review",
        speed=c_speed, keys=c_keys, captions=[],
    ),
]

ease = lambda x: x * x * x * (x * (6 * x - 15) + 10)


class Warp:
    """piecewise-linear raw<->output time for one clip, placed at output offset t0"""

    def __init__(self, clip, t0):
        self.b = [r for r, _ in clip["speed"]] + [clip["end"]]
        self.sp = [s for _, s in clip["speed"]]
        self.o = [t0]
        for i, s in enumerate(self.sp):
            self.o.append(self.o[-1] + (self.b[i + 1] - self.b[i]) / s)
        self.t0, self.t1 = t0, self.o[-1]

    def out(self, raw):
        raw = min(max(raw, self.b[0]), self.b[-1])
        for i, s in enumerate(self.sp):
            if raw <= self.b[i + 1]:
                return self.o[i] + (raw - self.b[i]) / s
        return self.t1

    def raw(self, t):
        for i, s in enumerate(self.sp):
            if t <= self.o[i + 1]:
                return self.b[i] + (t - self.o[i]) * s
        return self.b[-1]


t = 0.0
KEYS, CAPTIONS, CHAPTERS = [], [], []
for clip in CLIPS:
    w = clip["warp"] = Warp(clip, t)
    clip["okeys"] = [(w.out(r), z, x, y) for r, z, x, y in clip["keys"]]
    CAPTIONS += [(w.out(a) , w.out(b), text) for a, b, text in clip["captions"]]
    CHAPTERS.append((clip["chapter"], w.t0))
    if "chapter_split" in clip:
        CHAPTERS.append((clip["chapter_split"][1], w.out(clip["chapter_split"][0])))
    t = w.t1
END = t
TOTAL = END + OUTRO


