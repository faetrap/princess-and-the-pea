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

## Redesign round 2 (2026-12-08) — built

Feedback: everything looks too small; leg swing not obvious; add-task should pop/slide in on the
right side of the scene (over the window wall); use the Less-AI checklist
(`Obsidian-Claude/Web-Design/Less-AI Web Design Checklist.md`).

- [x] Bigger (no zoom — cropping would hide the window wall the add card sits on): desktop scene up to ~900px wide; camera zooms in on the bed (crop room edges) so the
      stack + princess fill more of the frame. Phone stays full width.
- [x] Add-task panel: "+ pea" button on the scene → card slides in from the right edge over the
      window wall, two steps:
        1. "How important is this task?" → Small pea (1 pt) / Big pea (3 pts)
        2. "What's the task?" → text field + Add
      New pea drops into the stack.
      Phone: same card slides up from the bottom (the right strip is ~120px, too narrow to type in).
- [x] Leg swing in code: slice lower legs off the sprite, swing them in a bigger arc
      (alternating kicks) + 1px body bob. Regenerate frames only if it still looks stiff.
- [x] Checklist effects: #2 pixel/dither page background in the blue palette; #1/#6 fine grain on
      cards; #16 pixel pea cursor; #10 morning-card line reveals word by word;
      #18–20 soft pop/squish/chime sounds, muted by default with a toggle.
- [x] Fonts (Pixelify Sans): free pixel font for title, buttons and morning card; rounded font kept for task text.
- [x] Verify in browser at desktop + 375px; tests still pass.

### Review round 2
- Verified in the Chromium pane at 800px, 1440×900 and 375px: add card slides in over the window
  (desktop) / up from the bottom (phone); pick size → type → pea drops into the stack and the list;
  morning card line reveals word by word; no console errors; 21 tests pass.
- Leg frames inspected at 6×: each leg rises 4px and kicks out 2px, alternating, 8 frames ≈ 1s.
- Not verified: sounds (can't hear them here), live motion of swing/slide (pane throttles
  animation), Safari/Firefox. The 1px body bob from the plan was skipped.

## Round 3 (2026-12-08) — built
- [x] Room art re-processed: palette-reduce (48 colours) at full size, then copy centre pixels to
      500×375 — no averaging. Was 250×188 with 7,307 blended colours (the blur). Room now has the
      same pixel density as the princess.
- [x] Fullscreen room: canvas covers the window at a whole-number scale, cropped around the bed.
      List lives in a floating panel (left on desktop; slides up over the room on phones/<900px).
- [x] × button and tap-outside-to-close on the morning card, sleep log and bedtime cards.
- [x] Bedtime text: "At this time every night, the princess dozes off to dreamland."
- Verified at 1440×900 and 375×812 in the Chromium pane; canvas pixels checked crisp; 21 tests pass.
- Trade-off: on wide screens the top of the canopy (crown) is cropped to keep the stack and rug in view.

## Round 4 (2026-12-08): bed on the right, controls on the left — built

New rooms received 2026-12-08 (day + night, aligned within 1 source px).

- [x] Process the new rooms on their own grid (one AI pixel = one game pixel, most-common colour per
      cell, 16 colours); drawn at 2×. Check zoomed: hard edges, flat colours.
- [x] Re-measure the bed spot (centre x, floor line) and update the scene's constants and the camera's focus.
- [x] Left panel holds everything: Tonight card, Add a pea, list, sleep log, bedtime, ? and sound.
- [x] Add flow opens inside the panel (steps 1–2 replace the button area), no card on the far side;
      the window stays visible.
- [x] Fullscreen camera: show the whole 16:9 room on laptops; on phones, zoom in on the bed as now.
- [x] Verify at 1440×900, 1920×1080, 1280×800 and 375×812.

### Review round 4
- Rooms: 277×156 art (16 colours day, 28 night so the candle glow stays warm), drawn at 2× → 554×312.
  Bed centre x 320, floor y 290, stack 128 wide (clears the bows).
- Checked at 1920×1080, 1440×900, 1280×800, 375×812; night replay with the new night room; 21 tests pass.
- Fixed: task names wrapped letter by letter in the narrower panel; the badge now sits under the name.
- Phone: when you type in the add step the page scrolls so the panel covers the stack (browser
  focus behaviour), and it scrolls back afterwards.

## Round 5 (2026-12-08) — built (finer room still to come)
- [x] Repeating tasks: "How often?" in step 2 — Just once / Every day / Weekdays. Repeats come back
      fresh after each bedtime; a missed one pokes (its points) but never grows; weekday tasks are
      off the list and don't count on Sat/Sun nights. 6 new tests (27 total), mutation-checked.
- [x] Bedtime picker: big time with − / + (15 min), quick picks 10 PM–1 AM, live "tonight that's in…".
- [x] Title moved to its own masthead top-left with the ? and sound icons; panel sits below it.
- [x] Laptops show the whole room (canopy never cut), anchored top-right; extra space is filled by
      stretching the wall/floor edge. Phones: room 66% of the screen, framed below the title.
- [x] Room processing merges near-identical colours (day 16→12, night 28→18) — less wall noise.
- [x] Finer room (pixels the princess's size): 468×263 at 1×; canopy centre x 270, bows 212–327, floor y 250; mattresses 112×16. Phone scale uses the exact cover fit unless a whole-pixel scale is within 10%; panel overlap 28→12px.
- [x] Night room on the new grid: 16 colours (glow rings are flat fills), merge threshold 10→13 to flatten the AI's faint curtain texture; 11 colours out.

## Round 6 (2026-12-08): clean room pixels, type levels
- [x] Room lines were dashed: the AI grid drifts (~3.55–3.75px), so thin lines straddled cells. Palette now comes from flat areas only (no anti-alias fuzz colours); thin strokes claim a cell at ≥25% share, keeping the stronger of two straddled cells so lines stay 1px.
- [x] Type system (bottom of style.css): pixel font for masthead/headings only; numbers and all buttons in M PLUS Rounded 800/700, tabular digits. Empty-state hint dropped to meta (13px soft).
- [x] Round 6b: removed "Added … Add another?"; peas sit in the seam near the mattress centre (9px + 15px steps); name sized by fitTitle() to exactly the panel width (--panel-w), ?/sound moved to the footer row; pixel font back on buttons (numbers stay rounded); "Tonight so far" and "Done today" share one sentence-case label style; mid-tone fringe next to dark outlines no longer rescued as lines.
- [x] Round 6c: "pts" → "pokes"; icon glyphs centred (padding 0); panel + title inset by --edge clamp(24px,4vw,72px); audit vs UI Design Principles: soft ink #46699a (5.1:1), all targets ≥44px, paddings on 4px scale, fixed pea column so task names align.
- [x] Princess blur: sprites now use the same no-averaging snap() as the rooms (flat-area palette, majority per cell, thin-line rescue, chroma key ignored). Same 40×65 / 77×34 size and identical alpha mask, so faces.js coordinates and the leg swing are unchanged. Kept her size: shrinking would average harder and blur more.
- [x] Kaomoji bubble padding in em (0.4em 0.9em). Each tier now has 3 faces (user's picks); kaomojiFor(tier, date) picks one per night so it stays put all day. 28 tests.
- [x] Grumpy sprite generated (see below).
- [x] Grumpy sprite (Awful nights): "Grumpy Princess with Messy Hair.png" → princess/sit-grumpy.png → game/princess-grumpy.png (38×64, grid 13.5 so she matches the normal height). Frown hand-placed via TOUCHUPS (detail was finer than the grid). Same hem row (42) so SEAT_ROW 46 holds; one frame, no leg swing.
- [x] Tap the princess: kaomoji steps to the next face of the same tier (kaomojiFor shift); hit-test maps screen → scene px via view; pea cursor on hover.
- [x] Panel scales (transform, --ui) up to 1.5× until it's ~6% of the window from the canopy; title refits to it. 1280: 1.30×, 1440: 1.15×, 1920: 1.5×. Phones unscaled.
- [x] Round 7 final check: panel scale toned down (cap 1.2×, gap 12% of width): 1440 = 1.0×, 1680 = 1.06×, 1920 = 1.2×. Audit across list, add steps 1–2, bedtime, log, guide, morning card, phone: contrast all ≥4.5:1; remaining targets raised to 44px (primary/cancel buttons, card ×, add-card ×; chips/repeat/"change" get invisible 44px hit areas); Escape and × close every card; tap-to-change works on phone; 28 tests in 4 time zones.

## Round 8 — panel polish (branch `dev/panel-polish`)
- [x] "Today's tasks" section label above the list (same style as "Tonight so far" / "Done today"; no colon, to match its siblings)
- [x] Task names 16 → 15px; pea sits beside the name
- [x] Each task shows its cost on the right ("3 pokes" / "1 poke", includes rotten peas, so rows add up to the Tonight total) — Yen picked this over tag / grouping / stripe
- [x] "X pokes" 32 → 28px; mood + kaomoji on its own line
- [x] Pixel moon before "She dozes off in…", moved 12px down
- Audit: group gap 28px vs label→list 8px; label aligned with cards; cost text 5.1:1; no horizontal scroll at 375; 28 tests pass
