#!/usr/bin/env python3
"""Build the version 2 contact icon masks from the Magnific vector masters.

Masters: tools/contact-icons/{phone,website,instagram,linkedin}.svg
(generated in Magnific with Nano Banana 2.1 against the "spraga-brand-icons-reference"
sheet, the same recipe as the guideline icons, then vectorized; black on white).

Output: assets/v2-contact-{kind}.png, 128x128, black silhouette on transparency.
The renderer tints the mask with the theme colour. Small-size tuning: inner white
cuts are widened so they stay open at 16 px, and all icons share one optical size.

Requires: pip install cairosvg scipy pillow numpy
Usage: python3 tools/make-v2-icons.py [--force]
"""
import io
import sys
from pathlib import Path

import cairosvg
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "tools" / "contact-icons"
SIZE = 128          # output mask size
WORK = 1024         # raster size for processing
MIN_CUT = 0.055     # minimum inner cut width, as a fraction of the icon box (~0.9 px at 16 px)
# Visual size within the box: square badges look bigger than a diagonal handset.
FILL = {"phone": 0.98, "website": 0.92, "instagram": 0.86, "linkedin": 0.86}


def build(kind, force):
    target = ROOT / "assets" / ("v2-contact-" + kind + ".png")
    if target.exists() and not force:
        print("skip", target.name)
        return
    png = cairosvg.svg2png(url=str(SOURCE / (kind + ".svg")), output_width=WORK, output_height=WORK)
    gray = np.asarray(Image.open(io.BytesIO(png)).convert("L"), dtype=np.float32) / 255
    ink = gray < 0.5

    # Crop to the silhouette.
    ys, xs = np.nonzero(ink)
    ink = ink[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    side = max(ink.shape)

    # Widen inner holes (white areas not connected to the outside) so they survive downscaling.
    padded = np.pad(ink, 2)
    background = ndimage.binary_fill_holes(padded) == 0
    holes = ~padded & ~background
    labels, count = ndimage.label(holes)
    sizes = ndimage.sum(holes, labels, range(1, count + 1))
    # Drop tiny highlight specks: they turn into grey noise at 16 px.
    keep = np.isin(labels, [i + 1 for i, s in enumerate(sizes) if s > (side * 0.03) ** 2])
    radius = max(0, int(round(MIN_CUT * side / 2 - 2)))
    if radius:
        keep = ndimage.binary_dilation(keep, iterations=radius) & ndimage.binary_fill_holes(padded)
    ink = (ndimage.binary_fill_holes(padded) & ~keep)[2:-2, 2:-2]

    # Centre on a square canvas at the kind's optical size, then downscale with antialiasing.
    box = int(round(side / FILL[kind]))
    canvas = np.zeros((box, box), dtype=np.uint8)
    top = (box - ink.shape[0]) // 2
    left = (box - ink.shape[1]) // 2
    canvas[top:top + ink.shape[0], left:left + ink.shape[1]] = ink * 255
    alpha = Image.fromarray(canvas, "L").resize((SIZE, SIZE), Image.LANCZOS)
    mask = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    mask.putalpha(alpha)
    mask.save(target, optimize=True)
    print("wrote", target.name)


if __name__ == "__main__":
    force = "--force" in sys.argv
    for kind in ["phone", "website", "instagram", "linkedin"]:
        build(kind, force)
