// Where each pea sits in the mattress stack. Pure, so it can be tested.
//
// The stack has 10 mattresses, index 0 = top (under the princess).
// Peas are only tucked under mattresses 3–8 (indices 2..7) — never the top 2 or bottom 2.
// Each seam has slots left and right of the middle where a pea bulges out.

export const MATTRESSES = 10;
export const PEA_LAYERS = [2, 3, 4, 5, 6, 7];
export const SLOTS_PER_SIDE = 3;
export const SLOTS = PEA_LAYERS.length * 2 * SLOTS_PER_SIDE; // 36
const LIFT = { small: 1, bad: 1, big: 2 };
const MAX_LIFT_PER_SEAM = 4;

/** Stable 32-bit FNV-1a hash, so a pea keeps its spot when other peas come and go. */
export function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** One entry per pea: each open task's own pea plus its bad peas. */
export function peasFor(tasks) {
  const out = [];
  const open = tasks.filter((t) => t.doneAt == null).sort((a, b) => a.createdAt - b.createdAt);
  for (const t of open) {
    out.push({ key: `${t.id}:main`, taskId: t.id, kind: t.size });
    for (let i = 0; i < (t.badPeas || 0); i++) out.push({ key: `${t.id}:bad${i}`, taskId: t.id, kind: 'bad' });
  }
  return out;
}

/**
 * Assign each pea a slot. Returns { placed: [{...pea, layer, side, slot}], overflow, lift }
 * where lift[layer] = how many pixels that mattress is pushed up by the peas under it.
 */
export function layoutPeas(peas) {
  const taken = new Array(SLOTS).fill(false);
  const placed = [];
  let overflow = 0;
  for (const pea of peas) {
    let s = hash(pea.key) % SLOTS;
    let tries = 0;
    while (taken[s] && tries < SLOTS) {
      s = (s + 7) % SLOTS; // 7 is coprime with 36 → visits every slot, and spreads neighbours apart
      tries++;
    }
    if (taken[s]) {
      overflow++;
      continue;
    }
    taken[s] = true;
    const layer = PEA_LAYERS[Math.floor(s / (2 * SLOTS_PER_SIDE))];
    const within = s % (2 * SLOTS_PER_SIDE);
    placed.push({ ...pea, layer, side: within < SLOTS_PER_SIDE ? 'left' : 'right', slot: within % SLOTS_PER_SIDE });
  }
  const lift = new Array(MATTRESSES).fill(0);
  for (const p of placed) lift[p.layer] = Math.min(MAX_LIFT_PER_SEAM, lift[p.layer] + LIFT[p.kind]);
  return { placed, overflow, lift };
}
