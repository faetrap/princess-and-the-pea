# Princess and the Pea

A to-do list where every unfinished task is a pea under the princess's mattresses.
Leave peas there past bedtime and she sleeps badly.

## How it plays

| | |
|---|---|
| **Small pea** | a small task — 1 point |
| **Big pea** | a big task — 3 pokes |
| **Bedtime** | midnight by default (change it under *Bedtime*) |
| **At bedtime** | leftover small peas grow big; leftover big peas sprout a **rotten pea** (2 pokes) |
| **Her sleep** | 0 pokes Perfect (≧◡≦) ♡ · 1–2 Okay (˘ω˘) · 3–5 Restless (；￣Д￣) · 6+ Awful (×_×) |
| **Her face** | each tier has 3 kaomoji, one per night; tap the princess to cycle them. After an Awful night she sits slumped, arms crossed |
| **Streak** | Perfect and Okay nights build it; Restless or Awful breaks it |
| **Repeating tasks** | every day or weekdays only; they come back after bedtime, poke if missed, never grow |
| **Missed nights** | if the app was closed, every missed bedtime plays out when you open it |

Finishing a task removes its pea and all its rotten peas. Deleting a task removes it with no penalty.
Everything is saved in your browser (localStorage) — no account.

## Run it

```bash
npm run serve        # http://localhost:5173  (needs Node 18+, no install step)
npm test             # game rules + pea layout
npm run test:tz      # same tests in four time zones (DST safety)
```

## Project layout

| Path | What |
|---|---|
| `src/engine.js` | Pure game rules: points, bedtime, growth, streaks |
| `src/layout.js` | Where each pea sits (only under mattresses 3–8) |
| `src/scene.js` | Canvas drawing: room, mattress stack, peas, princess |
| `src/faces.js` | Mood faces painted onto the princess sprites, pixel by pixel |
| `src/store.js` | localStorage save/load, never throws |
| `src/app.js` | Page wiring: add steps, list, bedtime replay, morning card, log, bedtime picker |
| `src/sound.js` | Small UI sounds made with Web Audio (off until you turn them on) |
| `src/backdrop.js` | Dithered pixel-gradient page background |
| `assets/bg/`, `assets/princess/` | Gen-AI source art (see `ASSETS.md`) |
| `assets/game/` | Processed art the game loads (rooms 468×263, drawn at 1×) — regenerate with `python3 -I tools/process_art.py` |
| `tools/serve.mjs` | Local dev server |

Debug: open `/?debug` to expose the raw 468×263 scene buffer as `window.__pea.buffer`.
