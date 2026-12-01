"""Renders the silent master: the three raw takes on a macOS-style desktop (menu bar,
windows with traffic lights), with the pacing and a smoothed camera from timeline.py,
then the end card.

Usage: python3 render.py [output.mp4]   (default: ../master/docs-review-silent.mp4)"""
import subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else "../master/docs-review-silent.mp4"

# The timeline (clips, speed warps, camera keys) lives in timeline.py.
_src = open("timeline.py").read()
_g = {}
exec(_src, _g)
CLIPS, END, FPS, SW, SH, Warp = _g["CLIPS"], _g["END"], _g["FPS"], _g["SW"], _g["SH"], _g["Warp"]
OUTRO = 2.6
TOTAL = END + OUTRO
ease = _g["ease"]

W, H = 1920, 1080                  # output
DW, DH = 3840, 2160                # desktop canvas (2x points)
MENU = 48                          # menu bar height
TITLE = 56                         # window title bar height
CW, CH = SW, SH                    # window content = the raw take (2880x1620)
WX = (DW - CW) // 2
WY = MENU + (DH - MENU - (TITLE + CH)) // 2
CX, CY = WX, WY + TITLE            # content origin on the desktop
R = 22
TERM_CROP = 88                     # the terminal page's own fake title strip, cropped off

FONT = "assets/Inter-{}.otf"
f = lambda w, s: ImageFont.truetype(FONT.format(w), s)
F_MENU, F_MENU_B, F_TITLE, F_CLOCK = f("Medium", 27), f("Bold", 27), f("SemiBold", 26), f("Medium", 27)

# ---- wallpaper: an original soft gradient in Cave's colours
def wallpaper():
    y, x = np.mgrid[0:DH // 4, 0:DW // 4].astype(np.float32)
    x /= DW / 4; y /= DH / 4
    img = np.zeros((DH // 4, DW // 4, 3), np.float32) + np.array([18, 22, 26], np.float32)
    blobs = [((0.15, 0.95), 0.55, (214, 120, 44)), ((0.85, 0.15), 0.6, (36, 88, 96)),
             ((0.55, 0.65), 0.45, (122, 64, 40)), ((0.95, 0.9), 0.5, (230, 170, 90)), ((0.25, 0.1), 0.4, (60, 70, 110))]
    for (bx, by), r, col in blobs:
        w = np.exp(-(((x - bx) ** 2 + (y - by) ** 2) / (r * r)))[..., None]
        img = img * (1 - 0.85 * w) + np.array(col, np.float32) * 0.85 * w
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((DW, DH), Image.BICUBIC)
    return im.filter(ImageFilter.GaussianBlur(30))

WALL = wallpaper()

def menubar(base, app):
    strip = base.crop((0, 0, DW, MENU)).filter(ImageFilter.GaussianBlur(24))
    strip = Image.blend(strip, Image.new("RGB", strip.size, (30, 30, 34)), 0.45)
    base.paste(strip, (0, 0))
    d = ImageDraw.Draw(base)
    x = 44
    d.text((x, MENU / 2), app, font=F_MENU_B, fill=(255, 255, 255), anchor="lm")
    x += F_MENU_B.getlength(app) + 46
    for m in ["File", "Edit", "View", "Window", "Help"]:
        d.text((x, MENU / 2), m, font=F_MENU, fill=(240, 240, 240), anchor="lm")
        x += F_MENU.getlength(m) + 42
    clock = "Tue 1 Dec  9:41 AM"
    cx = DW - 44 - F_CLOCK.getlength(clock)
    d.text((cx, MENU / 2), clock, font=F_CLOCK, fill=(255, 255, 255), anchor="lm")
    # battery
    bx = cx - 90
    d.rounded_rectangle((bx, 15, bx + 50, 33), 5, outline=(255, 255, 255), width=2)
    d.rounded_rectangle((bx + 4, 19, bx + 38, 29), 2, fill=(255, 255, 255))
    d.rectangle((bx + 52, 21, bx + 55, 27), fill=(255, 255, 255))
    # wifi
    wx, wy = bx - 52, 34
    for i, r in enumerate((22, 15, 8)):
        d.arc((wx - r, wy - r, wx + r, wy + r), 225, 315, fill=(255, 255, 255), width=4)
    d.ellipse((wx - 3, wy - 3, wx + 3, wy + 3), fill=(255, 255, 255))

def desktop(app, title, bar_color):
    base = WALL.copy().convert("RGBA")
    sh = Image.new("RGBA", (DW, DH), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((WX - 6, WY + 30, WX + CW + 6, WY + TITLE + CH + 60), R + 10, fill=(0, 0, 0, 190))
    base = Image.alpha_composite(base, sh.filter(ImageFilter.GaussianBlur(60)))
    d = ImageDraw.Draw(base)
    d.rounded_rectangle((WX, WY, WX + CW - 1, WY + TITLE + CH - 1), R, fill=bar_color)
    d.rectangle((WX, WY + TITLE - 1, WX + CW - 1, WY + TITLE - 1), fill=tuple(int(c * 0.7) for c in bar_color))
    for i, col in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)]):
        cx = WX + 40 + i * 40
        d.ellipse((cx - 12, WY + TITLE / 2 - 12, cx + 12, WY + TITLE / 2 + 12), fill=col)
    d.text((WX + CW / 2, WY + TITLE / 2), title, font=F_TITLE, fill=(200, 200, 196), anchor="mm")
    d.rounded_rectangle((WX - 1, WY - 1, WX + CW, WY + TITLE + CH), R + 1, outline=(255, 255, 255, 40), width=2)
    base = base.convert("RGB")
    menubar(base, app)
    return base

TERM_BG = (20, 23, 21)
APPS = [("Cave", "Cave — #launch", (31, 36, 33)), ("Terminal", "launch-notes — claude", (36, 38, 37)), ("Cave", "Cave", (31, 36, 33))]
BASES = [desktop(*a) for a in APPS]

# rounded mask for the bottom corners of the content
mask = Image.new("L", (CW, CH), 255)
md = ImageDraw.Draw(mask)
md.rectangle((0, CH - R, R, CH), fill=0); md.rectangle((CW - R, CH - R, CW, CH), fill=0)
md.pieslice((0, CH - 2 * R, 2 * R, CH), 90, 180, fill=255); md.pieslice((CW - 2 * R, CH - 2 * R, CW, CH), 0, 90, fill=255)
MASK = mask

# ---- camera: app-space keys (css px of the 1440x810 app) become desktop framing.
# The mapping is continuous: at zoom 1 the whole desktop shows, and as the zoom
# grows the frame eases from the desktop's centre onto the point of interest,
# so a zoom never starts with a jump.
def to_desk(z, x, y):
    k = ease(min(1.0, max(0.0, (z - 1.0) / 0.35)))
    dz = 1.0 + (z - 1.0) * 1.55
    return dz, DW / 2 + (CX + x * 2 - DW / 2) * k, DH / 2 + (CY + y * 2 - DH / 2) * k

SMOOTH_SECONDS = 0.42   # how long the camera takes to settle; larger is calmer

def camera(keys, t):
    if t <= keys[0][0]:
        return keys[0][1:]
    for (t0, z0, x0, y0), (t1, z1, x1, y1) in zip(keys, keys[1:]):
        if t <= t1:
            k = ease(min(1, max(0, (t - t0) / (t1 - t0)))) if t1 > t0 else 1
            return z0 + (z1 - z0) * k, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
    return keys[-1][1:]

class Reader:
    def __init__(self, clip):
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", clip["file"], "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
        self.have, self.img, self.last = -1, None, None

    def frame(self, raw_t):
        want = int(raw_t * FPS)
        while self.have < want:
            buf = self.p.stdout.read(SW * SH * 3)
            if len(buf) != SW * SH * 3:
                break
            self.have += 1
            self.last = buf
            if self.have == want:
                self.img = Image.frombuffer("RGB", (SW, SH), buf, "raw", "RGB", 0, 1)
        if self.img is None or self.have < want:
            self.img = Image.frombuffer("RGB", (SW, SH), self.last, "raw", "RGB", 0, 1)
        return self.img

def compose_desktop(i, raw):
    base = BASES[i].copy()
    if CLIPS[i]["file"].endswith("b.mp4"):
        content = Image.new("RGB", (CW, CH), TERM_BG)
        content.paste(raw.crop((0, TERM_CROP, SW, SH)), (0, 0))
    else:
        content = raw
    base.paste(content, (CX, CY), MASK)
    return base

def shoot(desk, z, x, y):
    vw, vh = DW / z, DH / z
    x0 = min(max(x - vw / 2, 0), DW - vw)
    y0 = min(max(y - vh / 2, 0), DH - vh)
    return desk.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + vw, y0 + vh))

# ---- end card: the desktop, dimmed, with Cave's icon and the feature name
SITE = "assets"
card = WALL.resize((W, H), Image.LANCZOS)
card = Image.blend(card, Image.new("RGB", (W, H), (10, 12, 11)), 0.45)
icon = Image.open(f"{SITE}/cave-icon.png").convert("RGBA").resize((148, 148), Image.NEAREST)
cl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
cd = ImageDraw.Draw(cl)
cl.paste(icon, ((W - 148) // 2, 330), icon)
cd.text((W / 2, 560), "Docs review", font=ImageFont.truetype("assets/Pxlvetica.ttf", 92), fill=(243, 228, 189), anchor="mm")
cd.text((W / 2, 650), "getcave.ai", font=ImageFont.truetype("assets/GeistPixel-Square.ttf", 30), fill=(200, 190, 160), anchor="mm")
card.paste(cl, (0, 0), cl)

XFADE = 0.45
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                        "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
# The whole camera path, frame by frame, then smoothed in time (zoom on a log
# scale) so moves start and stop gently, including across the cuts between takes.
NF = int(TOTAL * FPS)
path = []
for n in range(NF):
    tc = min(n / FPS, END - 1e-3)
    i = max(k for k, c in enumerate(CLIPS) if c["warp"].t0 <= tc)
    path.append(to_desk(*camera(CLIPS[i]["okeys"], tc)))
path = np.array(path, dtype=np.float64)
path[:, 0] = np.log(path[:, 0])
sigma = SMOOTH_SECONDS * FPS
kx = np.arange(-int(3 * sigma), int(3 * sigma) + 1)
kernel = np.exp(-(kx ** 2) / (2 * sigma ** 2)); kernel /= kernel.sum()
pad = len(kx) // 2
smooth = np.stack([np.convolve(np.pad(path[:, j], pad, mode="edge"), kernel, mode="valid") for j in range(3)], axis=1)
smooth[:, 0] = np.exp(smooth[:, 0])

readers = [Reader(c) for c in CLIPS]
prev_last = None
for n in range(NF):
    t = n / FPS
    tc = min(t, END - 1e-3)
    i = max(k for k, c in enumerate(CLIPS) if c["warp"].t0 <= tc)
    clip = CLIPS[i]
    z, x, y = smooth[n]
    frame = shoot(compose_desktop(i, readers[i].frame(clip["warp"].raw(tc))), z, x, y)
    since = tc - clip["warp"].t0
    if i > 0 and since < XFADE and prev_last is not None:
        frame = Image.blend(prev_last, frame, ease(since / XFADE))
    if i + 1 < len(CLIPS) and clip["warp"].t1 - tc <= 2 / FPS:
        prev_last = frame
    k = ease(min(1, max(0, (t - END) / 0.6)))
    if k > 0:
        frame = Image.blend(frame, card, k)
    enc.stdin.write(frame.tobytes())
enc.stdin.close(); enc.wait()
for r in readers:
    r.p.kill()
print("seconds", round(TOTAL, 2))
