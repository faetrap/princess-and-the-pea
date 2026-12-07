# Princess and the Pea — To-Do App: Plan

A to-do list where every open task is a pea under the princess's mattresses.
Leftover peas at bedtime get worse and ruin her sleep.

## Rules (agreed)

| Thing | Rule |
|---|---|
| Task sizes | **Small pea** = 1 pt · **Big pea** = 3 pts |
| Bedtime | **12:00 a.m.** (midnight) by default; changeable in settings |
| At bedtime, small pea still open | Grows into a **big pea** |
| At bedtime, big pea still open | Spawns one **bad pea** (2 pts), tied to the same task. Bad peas never grow. |
| Finishing a task | Removes its pea **and** all its bad peas |
| Sleep tier (total pts at bedtime) | **0** Perfect · **1–2** Okay · **3–5** Restless · **6+** Awful |
| Good-sleep streak | Perfect/Okay keep it going; Restless/Awful break it |
| Missed bedtimes (app closed) | On next open, every missed night is replayed in order: scored, logged, peas grow |
| Storage | Browser `localStorage`, single user, no account |

One ignored small task, by day: **1 → 3 → 5 → 7 → 9** pts (+2 per night once big).

## Look & feel

Kawaii Japanese anime / chibi, pastel castle, classic mattress stack (art spec in `ASSETS.md`).
Kaomoji appear **only for her mood and the sleep result** — above her head by day, and on
the morning result card:

| Tier | Kaomoji | Example card line |
|---|---|---|
| Perfect | (≧◡≦) ♡ | "Slept like a dream! (≧◡≦) ♡" |
| Okay | (˘ω˘) | "Not bad… (˘ω˘)" |
| Restless | (；￣Д￣) | "Something was poking me… (；￣Д￣)" |
| Awful | (×_×) | "I didn't sleep AT ALL (×_×)" |

Font: rounded kawaii UI font (e.g. "M PLUS Rounded 1c" from Google Fonts — covers the
Japanese glyphs kaomoji use, so they render the same on every device).

### Direction update (2026-11-27): pixel art

Chosen: **16-bit pixel art**, blue-dominant palette — baby blue `#BBD9F3`, powder blue, white,
creamy yellow `#FBFDC6` as the small accent. (Kaomoji + rounded font still apply to UI text.)

- **No black / dark-navy outlines** — outlines in medium blue only.
- **Net canopy:** sheer white net from a gold crown ring near the ceiling, draped down both sides
  of the stack, tied back with creamy yellow ribbons; princess on top stays fully visible.
- **Proportions:** stack ≈ 4× the princess's height; big arched window.
- **Mattresses + peas drawn in code**, not AI art: the stack is 10 mattresses.
  **Peas are tucked between mattresses 3–8 only** — never in the top 2 or bottom 2 —
  spread across those layers, poking out at the sides, and the layer bulges/wobbles with
  more peas. (Assumption: "first 2" = top two under the princess, "last 2" = bottom two on the frame.)
- AI art needed only for: room background (window, canopy, bed frame), princess sprites.
- AI "pixel art" has uneven, blurred pixels → snap every asset to a true pixel grid
  (downscale with nearest-neighbor) before it goes in `assets/`.
- Test image approved (2026-11-27) → ASSETS.md rewritten for pixel: 11 images
  (2 room backgrounds with empty middle + canopy behind the stack, 5 sitting sprites,
  4 sleeping sprites). Sprites on #00FF00 chroma key; faces/leg frames recombined in code.
- Mattress style in code should copy the reference: rounded bars, patterns (plain, cross
  dots, stripes, gingham, lace scallop), mostly blue/white, one creamy yellow.

## Scenes

- **Daytime (default view):** princess **sitting** on top of the mattress stack, **swinging her leg**.
  Her face/mood shows how she slept *last night* (4 moods). Peas visible under the bottom mattress.
- **Bedtime replay / morning reveal:** on open after a midnight has passed, play a short night scene
  (night sky, princess **asleep** in the pose for that tier), then the result card:
  "Last night: Restless (4 pts) — streak broken".
- **Sleep log:** list/calendar of past nights with tier + points, plus current and best streak.

## Tech

- Plain HTML + CSS + JS (ES modules), no build step. Hosted later via GitHub Pages.
- `src/engine.js` — pure logic (pea points, bedtime resolution, catch-up, streaks). No DOM.
- `src/store.js` — load/save to localStorage (versioned schema).
- `src/ui.js` — rendering + interactions.
- `assets/` — Gen-AI art per `ASSETS.md`. Placeholders (simple SVG shapes) until real art lands,
  same filenames, so art drops in with no code change.
- Tests: `node --test` on `engine.js` (no dependencies).

### Data model

```js
Task  { id, title, size: 'small'|'big', badPeas: 0, createdAt, doneAt: null }
Night { date, points, tier: 'perfect'|'okay'|'restless'|'awful' }
State { version, tasks: Task[], nights: Night[], bedtime: '00:00', lastResolvedAt }
```

### Bedtime resolution (for each midnight between `lastResolvedAt` and now)

1. Open tasks = not done before that midnight.
2. Points = Σ(small 1 / big 3) + 2 × badPeas → tier → append to `nights`.
3. Then grow: small → big; big → `badPeas += 1`.
4. `lastResolvedAt = that midnight`.

## Build checklist

- [x] 1. Scaffold: `index.html`, `src/`, README
- [x] 2. `engine.js` + tests (points, tiers, growth, multi-night catch-up, streak, DST/timezone edge)
- [x] 3. `store.js` with schema version + corrupted-data fallback
- [ ] 4. Task list UI: add (small/big), complete, delete — ✅ · **edit title — not built**
- [x] 5. Daytime scene: mattress stack, peas drawn per task, sitting princess + leg swing
- [x] 6. Bedtime replay + morning result card
- [x] 7. Sleep log + streak view
- [x] 8. Settings: bedtime time
- [x] 9. Gen-AI art processed into `assets/game/` (`tools/process_art.py`)
- [ ] 10. Verify in browser (desktop + phone width) — ✅ · **deploy to GitHub Pages — not done**

## Decisions made during the build

- Deleting a task removes it and its peas with no penalty.
- Pea display: 36 slots (6 seams × 2 sides × 3). Beyond that, extra peas still count for points
  but aren't drawn; the list shows every task. (No "+N" in the scene yet.)
- Undo a completion only until the next bedtime.
- Completed tasks are pruned 14 days after completion.
- Catch-up is capped at 400 missed nights.
- Room art drawn at 2× (250×188 → 500×376), princess/mattresses/peas at 1× — crisper characters.
- Mood faces are pixel patches in `src/faces.js`, tied to sprite coordinates: re-check them if
  `princess-*.png` is regenerated.

## Review (2026-12-07)

**Verified**
- 21 unit tests pass in New York, London, Tokyo and UTC; mutation check (bad peas +2, peas in
  top/bottom layers) makes them fail as expected.
- In the browser: add small/big, finish → points drop, undo, two-step delete, reload keeps data,
  3-night catch-up (7 → 13 → 19 pts, "1 grew big, 8 rotten" — matches hand calculation),
  night replay scene, morning card, sleep log, bedtime change (countdown shifts 30 min),
  phone width 375 px, no console errors.
- All 8 mood faces and the leg-swing frames inspected at 5× zoom.

**Not verified / known gaps**
- Not tested in Safari or Firefox (only the app's Chromium pane).
- Night fade + leg swing only seen as snapshots; the preview pane throttles animation.
- Restless sleep brow is subtle; relies on sweat-drop effect to read.
- No title editing; no "+N" pea counter in the scene.
