// Page background: a low-resolution pixel gradient, ordered-dithered in the baby-blue palette
// (checklist #2/#4), so the page matches the pixel-art scene. Generated once, no image file.
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const RAMP = ['#9fc6ec', '#b0d1f1', '#bbd9f3', '#cbe2f6', '#dcecf9'];

export function pixelBackdrop(w = 96, h = 72) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  // soft glows: light pools around the top centre and lower corners
  const glows = [
    [0.5, 0.05, 0.55, 1],
    [0.08, 0.95, 0.35, 0.6],
    [0.95, 0.75, 0.3, 0.5],
  ];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0.35 - 0.25 * (y / h); // darker toward the bottom
      for (const [gx, gy, r, s] of glows) {
        const d = Math.hypot(x / w - gx, (y / h - gy) * (h / w));
        v += s * Math.max(0, 1 - d / r) ** 2;
      }
      const level = Math.max(0, Math.min(RAMP.length - 1.001, v * (RAMP.length - 1)));
      const base = Math.floor(level);
      const step = level - base > (BAYER[y % 4][x % 4] + 0.5) / 16 ? 1 : 0;
      g.fillStyle = RAMP[base + step];
      g.fillRect(x, y, 1, 1);
    }
  }
  return c.toDataURL();
}
