// Draws the bedroom on a small canvas that CSS scales up with crisp pixels.
// Room art is 250×188, drawn at 2× → 500×376. Princess, mattresses and peas are drawn at 1×.
import { MATTRESSES, peasFor, layoutPeas } from './layout.js';
import { SIT_FACES, SLEEP_FACES, FACE_SKIN_AT, paintFace, legFrame, INK } from './faces.js';

export const W = 500;
export const H = 376;
const CX = 218; // centre of the canopy
const FLOOR_Y = 324; // bottom of the stack, on the rug
const MW = 148; // mattress width
const MH = 18; // mattress height
const SEAT_ROW = 46; // sprite row where she sits
const OUT = '#3f6fb0';

const C = {
  white: '#fbfdff', blue: '#bbd9f3', powder: '#a6cbee', light: '#dcebf9', cream: '#fbf3c0',
  deep: '#8db8e6', gold: '#f2d36b',
};

// Top (0) → bottom (9), echoing the reference image.
const MATTRESS_STYLE = [
  { fill: C.white, pattern: 'fluffy' },
  { fill: C.blue },
  { fill: C.white, pattern: 'cross', ink: C.powder },
  { fill: C.cream },
  { fill: C.white, pattern: 'stripes', ink: C.powder },
  { fill: C.white, pattern: 'lace' },
  { fill: C.light, pattern: 'cross', ink: C.white },
  { fill: C.white },
  { fill: C.light, pattern: 'gingham', ink: C.powder },
  { fill: C.blue, pattern: 'lace' },
];

// How far each mattress slides sideways, by tonight's sleep tier.
const WOBBLE = { perfect: 0, okay: 1, restless: 2, awful: 4 };
const WOBBLE_DIR = [0, 1, -1, 1, -1, 1, -1, 1, -1, 0];

// '#' outline, 'o' body, 'h' shine, 'x' rot spot
const PEA = {
  small: {
    r: ['  ###  ', ' #ooo# ', '#ohooo#', '#ohooo#', '#ooooo#', ' #ooo# ', '  ###  '],
    o: '#97c459', h: '#3f6a17',
  },
  big: {
    r: [
      '   ####   ', '  #oooo#  ', ' #ohhooo# ', '#ohhooooo#', '#ohoooooo#',
      '#oooooooo#', '#oooooooo#', ' #oooooo# ', '  #oooo#  ', '   ####   ',
    ],
    o: '#6aa632', h: '#335812',
  },
  bad: {
    r: ['  ###  ', ' #oxo# ', '#xooox#', '#ooxoo#', '#oxoox#', ' #ooo# ', '  ###  '],
    o: '#cfc663', h: '#6f5e22', x: '#8a6d2c',
  },
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

export async function loadArt(base = 'assets/game/') {
  const [day, night, sit, sleep] = await Promise.all(
    ['room-day.png', 'room-night.png', 'princess-sit.png', 'princess-sleep.png'].map((f) => loadImage(base + f)),
  );
  const sitMood = {};
  const sleepMood = {};
  for (const mood of ['perfect', 'okay', 'restless', 'awful']) {
    const face = paintFace(sit, SIT_FACES[mood], FACE_SKIN_AT.sit);
    sitMood[mood] = [face, legFrame(face, 'right'), face, legFrame(face, 'left')];
    sleepMood[mood] = paintFace(sleep, SLEEP_FACES[mood], FACE_SKIN_AT.sleep);
  }
  return { day, night, sitMood, sleepMood };
}

/** Pixel-rounded rectangle: outline then fill, corners cut by an inset profile. */
function bar(g, x, y, w, h, fill) {
  const inset = (r) => (r === 0 || r === h - 1 ? 3 : r === 1 || r === h - 2 ? 1 : 0);
  g.fillStyle = OUT;
  for (let r = 0; r < h; r++) g.fillRect(x + inset(r), y + r, w - 2 * inset(r), 1);
  g.fillStyle = fill;
  for (let r = 1; r < h - 1; r++) {
    const i = inset(r) + 1 + (r === 1 || r === h - 2 ? 1 : 0);
    g.fillRect(x + i, y + r, w - 2 * i, 1);
  }
}

function drawMattress(g, i, x, y) {
  const s = MATTRESS_STYLE[i];
  bar(g, x, y, MW, MH, s.fill);
  g.fillStyle = s.ink || C.powder;
  const y0 = y + 3;
  const y1 = y + MH - 4;
  if (s.pattern === 'cross') {
    for (let px = x + 14; px < x + MW - 10; px += 18) {
      const cy = y + 8;
      g.fillRect(px, cy, 3, 1);
      g.fillRect(px + 1, cy - 1, 1, 3);
    }
  } else if (s.pattern === 'stripes') {
    for (let px = x + 6; px < x + MW - 6; px += 6) g.fillRect(px, y0, 3, y1 - y0 + 1);
  } else if (s.pattern === 'gingham') {
    for (let px = x + 6; px < x + MW - 6; px += 6) g.fillRect(px, y0, 2, y1 - y0 + 1);
    g.globalAlpha = 0.6;
    for (let py = y0; py <= y1; py += 5) g.fillRect(x + 4, py, MW - 8, 2);
    g.globalAlpha = 1;
  } else if (s.pattern === 'lace') {
    g.fillStyle = C.white;
    for (let px = x + 4; px < x + MW - 6; px += 6) {
      g.fillRect(px, y + MH - 3, 4, 1);
      g.fillRect(px + 1, y + MH - 2, 2, 1);
    }
    g.fillStyle = OUT;
    for (let px = x + 4; px < x + MW - 6; px += 6) g.fillRect(px + 4, y + MH - 3, 1, 1);
  } else if (s.pattern === 'fluffy') {
    g.fillStyle = OUT;
    for (let px = x + 8; px < x + MW - 8; px += 10) g.fillRect(px, y + 1, 4, 1);
    g.fillStyle = s.fill;
    for (let px = x + 8; px < x + MW - 8; px += 10) g.fillRect(px, y + 2, 4, 1);
  }
  // soft shade along the bottom
  if (s.pattern !== 'lace') {
    g.fillStyle = 'rgba(63,111,176,0.18)';
    g.fillRect(x + 3, y + MH - 3, MW - 6, 1);
  }
}

function drawPea(g, kind, cx, cy) {
  const p = PEA[kind];
  const rows = p.r;
  const ox = cx - Math.floor(rows[0].length / 2);
  const oy = cy - Math.floor(rows.length / 2);
  rows.forEach((row, ry) => {
    [...row].forEach((ch, rx) => {
      if (ch === ' ') return;
      g.fillStyle = ch === '#' ? p.h : ch === 'x' ? p.x : ch === 'h' ? '#d4edaa' : p.o;
      g.fillRect(ox + rx, oy + ry, 1, 1);
    });
  });
  if (kind === 'bad') {
    // little stink wisps
    g.fillStyle = '#b3ab52';
    g.fillRect(ox + 1, oy - 2, 1, 1);
    g.fillRect(ox + 2, oy - 3, 1, 1);
  }
}

function sprinkle(g, pts, color) {
  g.fillStyle = color;
  for (const [x, y] of pts) g.fillRect(x, y, 1, 1);
}

/** Small pixel effects around her head, by mood. hx, hy = top-left of the sprite. */
function drawEffects(g, mood, hx, hy, asleep, t) {
  const blink = Math.floor(t / 500) % 2;
  if (asleep) {
    if (mood === 'perfect' || mood === 'okay') {
      const zs = mood === 'perfect' ? 3 : 1;
      g.fillStyle = INK;
      for (let i = 0; i < zs; i++) {
        const zx = hx + 30 + i * 7;
        const zy = hy - 6 - i * 6 - ((Math.floor(t / 600) + i) % 2);
        g.fillRect(zx, zy, 4, 1);
        g.fillRect(zx + 2, zy + 1, 1, 1);
        g.fillRect(zx + 1, zy + 2, 1, 1);
        g.fillRect(zx, zy + 3, 4, 1);
      }
    }
    if (mood === 'restless') {
      sprinkle(g, [[hx + 6, hy + 2], [hx + 4, hy + 4], [hx + 36, hy + 1], [hx + 38, hy + 3]], INK); // motion ticks
      sprinkle(g, [[hx + 31, hy + 6], [hx + 31, hy + 7], [hx + 30, hy + 8], [hx + 32, hy + 8]], '#8fc4f0');
    }
    if (mood === 'awful') drawCloud(g, hx + 14, hy - 14, t);
    return;
  }
  if (mood === 'perfect') {
    const sp = blink ? [[hx - 3, hy + 10], [hx + 43, hy + 6]] : [[hx - 2, hy + 4], [hx + 42, hy + 14]];
    for (const [x, y] of sp) sprinkle(g, [[x, y - 1], [x - 1, y], [x, y], [x + 1, y], [x, y + 1]], C.gold);
  }
  if (mood === 'restless') {
    sprinkle(g, [[hx + 33, hy + 9], [hx + 33, hy + 10], [hx + 32, hy + 11], [hx + 33, hy + 11], [hx + 34, hy + 11], [hx + 33, hy + 12]], '#8fc4f0');
  }
  if (mood === 'awful') drawCloud(g, hx + 6, hy - 12, t);
}

function drawCloud(g, x, y, t) {
  const dy = Math.floor(t / 700) % 2;
  g.fillStyle = '#7d86a8';
  g.fillRect(x + 2, y + dy, 20, 5);
  g.fillRect(x, y + 1 + dy, 24, 3);
  g.fillRect(x + 5, y - 2 + dy, 8, 3);
  g.fillRect(x + 12, y - 1 + dy, 6, 2);
  g.fillStyle = '#5c6688';
  g.fillRect(x + 5, y + 6 + dy, 1, 2);
  g.fillRect(x + 11, y + 6 + dy, 1, 3);
  g.fillRect(x + 17, y + 6 + dy, 1, 2);
}

/**
 * Draw one frame.
 * opts: { tasks, mood: tier id for her face, wobble: tier id for the stack,
 *         night: 0..1 (crossfade), asleep: bool, t: ms for animation }
 * Returns the princess's head position (canvas px) so the page can place the kaomoji bubble.
 */
export function drawScene(g, art, opts) {
  const { tasks, mood, wobble, night = 0, asleep = false, t = 0 } = opts;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H);
  g.drawImage(art.day, 0, 0, W, H);
  if (night > 0) {
    g.globalAlpha = night;
    g.drawImage(art.night, 0, 0, W, H);
    g.globalAlpha = 1;
  }

  const { placed, overflow, lift } = layoutPeas(peasFor(tasks));
  const amp = WOBBLE[wobble] || 0;

  // y of each mattress (bottom-up), pushed up by peas underneath
  const ys = new Array(MATTRESSES);
  let y = FLOOR_Y;
  for (let i = MATTRESSES - 1; i >= 0; i--) {
    y -= MH - 1 + lift[i]; // -1: mattresses overlap by their outline
    ys[i] = y;
  }
  const xs = ys.map((_, i) => CX - MW / 2 + amp * WOBBLE_DIR[i]);

  // contact shadow on the rug
  g.fillStyle = 'rgba(63,111,176,0.22)';
  g.fillRect(CX - MW / 2 - 4, FLOOR_Y - 1, MW + 8, 3);

  for (let i = MATTRESSES - 1; i >= 0; i--) drawMattress(g, i, xs[i], ys[i]);

  // peas sit in the seam under their mattress, poking out at the sides
  for (const p of placed) {
    const seamY = ys[p.layer] + MH - 1 + Math.floor(lift[p.layer] / 2);
    // slot 0 pokes out past the edge; slots 1–2 bulge out of the seam a little further in
    const off = p.slot * 11 - 1;
    const px = p.side === 'left' ? xs[p.layer] + off : xs[p.layer] + MW - 1 - off;
    drawPea(g, p.kind, px, seamY);
  }

  // princess
  const top = ys[0];
  let hx;
  let hy;
  if (asleep) {
    const img = art.sleepMood[mood] || art.sleepMood.okay;
    hx = CX - Math.floor(img.width / 2);
    hy = top - img.height + 6;
    // pillow under her head
    bar(g, hx - 4, top - 6, 24, 8, C.white);
    g.drawImage(img, hx, hy);
    // blanket over her legs
    bar(g, hx + 36, top - 12, 42, 13, C.blue);
    g.fillStyle = C.white;
    for (let bx = hx + 40; bx < hx + 74; bx += 6) g.fillRect(bx, top - 9, 2, 1);
  } else {
    const frames = art.sitMood[mood] || art.sitMood.okay;
    const img = frames[Math.floor(t / 380) % frames.length];
    hx = CX - Math.floor(img.width / 2);
    hy = top + 4 - SEAT_ROW;
    g.drawImage(img, hx, hy);
  }
  drawEffects(g, mood, hx, hy, asleep, t);

  return { headX: hx + 34, headY: hy + 6, peas: placed.length + overflow, overflow };
}
