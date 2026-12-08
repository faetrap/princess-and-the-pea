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
    ("bg/room-night.png", "room-night.png", False, 16, "bg/room-day.png"),  # glow rings are flat fills, so 16 keeps them
    ("princess/sit-base.png", "princess-sit.png", True, 16, None),
    ("princess/sleep-base.png", "princess-sleep.png", True, 16, None),
    ("princess/sit-grumpy.png", "princess-grumpy.png", True, 16, None),  # Awful nights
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


ROOM_COLORS = 16
# Sprites whose measured block size is off: the grumpy edit draws a busy face that confuses the
# measure (13.0); 13.5 makes her the same height as the normal sitting sprite.
SPRITE_BLOCK = {"princess/sit-grumpy.png": 13.5}
# Hand-placed pixels after processing (x, y in the output sprite): detail finer than the grid.
OUTLINE = (42, 105, 192)
SKIN = (250, 219, 213)
TOUCHUPS = {
    # frown one row above the chin line, so it doesn't read as part of the jaw
    "princess-grumpy.png": [(21, 23, OUTLINE), (22, 23, OUTLINE), (20, 24, OUTLINE), (23, 24, OUTLINE),
                            (21, 24, SKIN), (22, 24, SKIN)],
}
MERGE_WITHIN = 13  # max per-channel difference for two colours to count as the same
ROOM_GRID = {}  # src -> (w, h), so the night room uses the day room's grid


FLAT_WITHIN = 14  # max colour spread in a 3×3 patch to count as a flat fill, not an edge
LINE_SHARE = 0.25  # min share of a cell a thin line needs to claim it


def thin_parts(idx, pal, colors, block):
    """For each palette colour, the pixels that belong to thin strokes (narrower than about one
    AI pixel): what an opening removes. Works per pixel, so a colour used both for a big fill
    (window sky) and for thin lines (brick outlines) gets only its lines treated as lines."""
    from scipy.ndimage import binary_opening
    r = max(1, int(block * 0.6))
    se = np.ones((2 * r + 1, 2 * r + 1), bool)
    from scipy.ndimage import binary_dilation
    counts = np.bincount(idx[idx < colors], minlength=colors)  # ignore the chroma-key bin
    lum = pal @ np.array([0.3, 0.59, 0.11])
    wall = lum[counts.argmax()]
    out = {}
    for k in range(colors):
        m = idx == k
        if m.sum() < 200:
            continue
        thin = m & ~binary_opening(m, se)
        if lum[k] < wall:  # a mid-tone hugging a darker line is that line's blurred edge, not a line
            darker = np.isin(idx, np.where(lum < lum[k])[0])
            thin &= ~binary_dilation(darker, np.ones((5, 5), bool))
        if thin.sum() >= 200:
            out[k] = thin
    return out


def snap(img, w, h, colors, key=None):
    """One AI "pixel" -> one game pixel, without averaging (averaging smears pixels into blur).
    Palette from flat areas only (the AI anti-aliases edges; those in-between shades would become
    colours of their own and leave fuzz beside every line), then each grid cell takes its most
    common colour, with thin lines rescued. `key`: mask of chroma-key pixels to ignore.
    Returns (palette, cells)."""
    from scipy.ndimage import maximum_filter, minimum_filter
    a = np.asarray(img).astype(int)
    spread = np.max([maximum_filter(a[..., c], 3) - minimum_filter(a[..., c], 3) for c in range(3)], axis=0)
    ok = spread <= FLAT_WITHIN
    if key is not None:
        ok &= ~binary_dilation_(key, 2)
    flat = (a[ok] // 4 * 4).astype(np.uint8)
    uniq, counts = np.unique(flat, axis=0, return_counts=True)
    keep = counts >= 40  # ignore stray specks
    # sqrt weights so the big fills don't drown out small accents (bows, outlines)
    reps = np.ceil(np.sqrt(counts[keep])).astype(int)
    strip = Image.fromarray(np.repeat(uniq[keep], reps, axis=0).reshape(1, -1, 3))
    pq = strip.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE, kmeans=2)
    idx = np.asarray(img.quantize(palette=pq, dither=Image.Dither.NONE)).astype(int)
    pal = np.array(pq.getpalette()[:colors * 3]).reshape(-1, 3)
    if key is not None:
        idx[key] = colors  # its own bin, never chosen as a colour
    sx, sy = img.width / w, img.height / h
    cover = np.zeros((colors + 1, h, w))
    for y in range(h):
        y0, y1 = int(y * sy), max(int(y * sy) + 1, int((y + 1) * sy))
        for x in range(w):
            x0, x1 = int(x * sx), max(int(x * sx) + 1, int((x + 1) * sx))
            c = idx[y0:y1, x0:x1].ravel()
            cover[:, y, x] = np.bincount(c, minlength=colors + 1) / c.size
    cells = cover[:colors].argmax(0)
    # The AI's pixel grid drifts, so a thin outline often straddles two cells and loses the
    # majority vote in both -> dashed lines. A cell takes a thin line if it holds a fair share of
    # it and more than its neighbour across the line (so the line stays one pixel thick).
    for k, thin in thin_parts(idx, pal, colors, sx).items():
        me = np.zeros((h, w))
        for y in range(h):
            y0, y1 = int(y * sy), max(int(y * sy) + 1, int((y + 1) * sy))
            row = thin[y0:y1]
            for x in range(w):
                x0, x1 = int(x * sx), max(int(x * sx) + 1, int((x + 1) * sx))
                me[y, x] = row[:, x0:x1].mean()
        c = np.pad(me, 1)
        up, down, left, right = c[:-2, 1:-1], c[2:, 1:-1], c[1:-1, :-2], c[1:-1, 2:]
        horiz = left + right >= up + down  # line runs left-right: compare with cells above/below
        across = np.where(horiz, (me > up) & (me >= down), (me > left) & (me >= right))
        cells[(me >= LINE_SHARE) & across] = k
    # merge near-identical colours into the more common one (they leave faint noise on fills)
    counts = np.bincount(cells.ravel(), minlength=colors)
    order = np.argsort(-counts)
    target = np.arange(colors)
    for i, a_ in enumerate(order):
        for b in order[:i]:
            if target[b] == b and np.abs(pal[a_] - pal[b]).max() <= MERGE_WITHIN:
                target[a_] = b
                break
    return pal, target[cells]


def binary_dilation_(m, r):
    from scipy.ndimage import binary_dilation
    return binary_dilation(m, np.ones((2 * r + 1, 2 * r + 1), bool))


def process_room(src, out, same_grid_as=None, colors=ROOM_COLORS):
    """Backgrounds: snapped to the AI's pixel grid (see snap)."""
    img = Image.open(SRC / src).convert("RGB")
    if same_grid_as:
        w, h = ROOM_GRID[same_grid_as]
    else:
        s = block_size(np.asarray(img).astype(int))
        w, h = round(img.width / s), round(img.height / s)
    ROOM_GRID[src] = (w, h)
    pal, cells = snap(img, w, h, colors)
    OUT.mkdir(exist_ok=True)
    Image.fromarray(pal[cells].astype(np.uint8)).save(OUT / out)
    print(f"{src:28s} grid           -> {out:20s} {w}x{h}, {len(np.unique(cells))} colours")


def process(src, out, sprite, colors, same_grid_as):
    if not sprite:
        return process_room(src, out, same_grid_as, colors or ROOM_COLORS)
    img = Image.open(SRC / src).convert("RGB")
    a = np.asarray(img).astype(int)
    s = SPRITE_BLOCK.get(src) or block_size(a)
    w, h = round(img.width / s), round(img.height / s)
    key = is_key(a)
    # Alpha: same rule as before (cell mostly not green), so the outline and crop — and with them
    # the face and leg coordinates in faces.js — stay exactly where they were.
    cover = Image.fromarray((~key * 255).astype(np.uint8)).resize((w, h), Image.BOX)
    alpha = (np.asarray(cover) > 110).astype(np.uint8) * 255
    pal, cells = snap(img, w, h, colors, key)
    rgba = np.dstack([pal[cells].astype(np.uint8), alpha])
    ys, xs = np.where(rgba[..., 3] > 0)  # crop to content
    rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
    for x, y, c in TOUCHUPS.get(out, []):
        rgba[y, x] = (*c, 255)
    OUT.mkdir(exist_ok=True)
    Image.fromarray(rgba.astype(np.uint8), "RGBA").save(OUT / out)
    print(f"{src:28s} block {s:5.2f}px -> {out:20s} {rgba.shape[1]}x{rgba.shape[0]}, {len(np.unique(cells[alpha > 0]))} colours")


if __name__ == "__main__":
    for job in JOBS:
        if not (SRC / job[0]).exists():
            print(f"{job[0]:28s} missing, skipped")
            continue
        process(*job)
