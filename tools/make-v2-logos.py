"""Generate version 2 logo PNGs (448x448) for the Brand/Accent themes.

Source: assets/apple-normal-logo-448.png (blob #042F20, wordmark #69AC3E).
Each pixel is decomposed into blob/wordmark mix + alpha, then recolored:
normal = blob foreground, wordmark background; inverted = swapped.
Transparent themes knock the wordmark out so the mail background shows through.
Only writes new files; never overwrites existing v1 assets.
Usage: python3 tools/make-v2-logos.py
"""
import os
import sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
THEMES = {
    "nectar-pit": ("FFF5AD", "9E243D"),
    "husk-greeny": ("FFF478", "366132"),
    "zest-greeny": ("F8E006", "366132"),
    "husk-umber": ("FFF478", "746901"),
    "amber-transparent": (None, "D66931"),
}
src = np.array(Image.open(os.path.join(ROOT, "assets/apple-normal-logo-448.png")).convert("RGBA")).astype(float)
blob, word = np.array([0x04, 0x2F, 0x20], float), np.array([0x69, 0xAC, 0x3E], float)
rgb, alpha = src[..., :3], src[..., 3:]
d = word - blob
t = np.clip(((rgb - blob) @ d) / (d @ d), 0, 1)[..., None]
hexrgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)

def save(name, image):
    path = os.path.join(ROOT, "assets", name)
    if os.path.exists(path) and "--force" not in sys.argv:
        print("exists, skipped:", name)
        return
    Image.fromarray(image.clip(0, 255).round().astype("uint8")).save(path, optimize=True)
    print("wrote", name)

for theme, (background, foreground) in THEMES.items():
    fg = hexrgb(foreground)
    if background is None:
        out = np.concatenate([np.broadcast_to(fg, rgb.shape), alpha * (1 - t)], -1)
        save(f"{theme}-logo.png", out)
        continue
    bg = hexrgb(background)
    save(f"{theme}-normal-logo.png", np.concatenate([fg * (1 - t) + bg * t, alpha], -1))
    save(f"{theme}-inverted-logo.png", np.concatenate([bg * (1 - t) + fg * t, alpha], -1))
