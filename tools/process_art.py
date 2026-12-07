"""Snap Gen-AI "pixel art" to a true pixel grid and cut out the green chroma key.

AI images fake pixel art: each "pixel" is a slightly blurry block of ~5–15 real pixels.
This script measures that block size, shrinks each image so one block = one pixel,
reduces it to a small palette (removes the blur), and keys out #00FF00 for sprites.

Usage:  python3 -I tools/process_art.py          (reads assets/, writes assets/game/)
"""
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets"
OUT = SRC / "game"

# (source, output, is_sprite, palette size or None to keep colours, same_grid_as)
# The night room must use the day room's grid so the two line up pixel-for-pixel.
JOBS = [
    ("bg/room-day.png", "room-day.png", False, None, None),
    ("bg/room-night.png", "room-night.png", False, None, "bg/room-day.png"),
    ("princess/sit-base.png", "princess-sit.png", True, 16, None),
    ("princess/sleep-base.png", "princess-sleep.png", True, 16, None),
]


def is_key(a):
    """Pure-ish green background pixels."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (g > 180) & (r < 110) & (b < 110)


def block_size(a):
    """Most common thickness of the medium-blue outline = size of one fake pixel."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (b > 150) & (b - r > 80) & (r < 120) & (g < 170)
    runs = Counter()
    for M in (m, m.T):
        for row in M[::5]:
            d = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
            starts, ends = np.where(d == 1)[0], np.where(d == -1)[0]
            runs.update(int(x) for x in ends - starts if 3 <= x <= 40)
    # weighted mean of the top few run lengths is steadier than the single mode
    top = runs.most_common(3)
    return sum(k * v for k, v in top) / sum(v for _, v in top)


def process(src, out, sprite, colors, same_grid_as):
    img = Image.open(SRC / src).convert("RGB")
    a = np.asarray(img).astype(int)
    grid_src = np.asarray(Image.open(SRC / same_grid_as).convert("RGB")).astype(int) if same_grid_as else a
    s = block_size(grid_src)
    w, h = round(img.width / s), round(img.height / s)

    if sprite:
        key = is_key(a)
        # replace key with neighbouring outline-ish colour so it doesn't bleed into the average
        a2 = a.copy()
        a2[key] = (63, 102, 144)
        small = Image.fromarray(a2.astype(np.uint8)).resize((w, h), Image.BOX)
        cover = Image.fromarray((~key * 255).astype(np.uint8)).resize((w, h), Image.BOX)
        alpha = (np.asarray(cover) > 110).astype(np.uint8) * 255
    else:
        small = img.resize((w, h), Image.BOX)

    # Sprites: palette-reduce to kill blur and stray in-between colours.
    # Backgrounds (colors=None): the box resize is already flat enough, and
    # quantizing merges small accents (yellow bows, crown) into the cream.
    q = small if colors is None else small.quantize(
        colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    rgba = np.dstack([np.asarray(q), alpha if sprite else np.full((h, w), 255, np.uint8)])

    if sprite:  # crop to content
        ys, xs = np.where(rgba[..., 3] > 0)
        rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

    OUT.mkdir(exist_ok=True)
    Image.fromarray(rgba.astype(np.uint8), "RGBA").save(OUT / out)
    print(f"{src:28s} block {s:5.2f}px -> {out:20s} {rgba.shape[1]}x{rgba.shape[0]}")


if __name__ == "__main__":
    for job in JOBS:
        process(*job)
