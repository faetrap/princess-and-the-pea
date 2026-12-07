# Art assets to generate (Gen AI) — pixel art

**Style reference:** the approved test image (pastel blue castle bedroom, net canopy with gold
crown ring and yellow bows, big arched window on the right, princess on a 10-mattress stack).
Save it as `assets/_reference/scene.png` — it's not used in the app, but every prompt below
builds on it.

**5 images total** (cut from 11 on 2026-12-07). The app draws the **mattress stack, peas and
all mood faces/effects in code** — only the room and the princess's two poses are AI art.

## Status

| File | Status |
|---|---|
| `_reference/scene.png` | ✅ done |
| `bg/room-day.png` | ✅ done (1448×1086 — the master background) |
| `bg/room-night.png` | ✅ done (aligned with day to within 0–3 px) |
| `princess/sit-base.png` | ✅ done (legs side by side, barefoot) |
| `princess/sit-leg2.png` | ⏳ optional — code can fake the swing with a 1–2 px foot shift |
| `princess/sleep-base.png` | ⏳ needed |

## How the layers fit together

```
back   bg/room-*.png          room + window + canopy + rug, EMPTY middle (no stack, no princess)
       [code] mattress stack + peas
front  princess/*.png         sprite placed on the top mattress
```

The canopy lives in the background, behind the stack, so peas poking out the sides stay visible.

## Rules for every image

1. **Use your generator's edit feature** (ChatGPT image edit, Midjourney "vary region", etc.)
   with the reference attached, instead of starting from scratch. Edits keep the same princess
   and room; fresh generations drift.
2. **Sprites on a flat chroma background:** solid pure green `#00FF00`. Pixel art + flat key
   colour = I can cut it out exactly, zero fringe.
3. Don't worry about the uneven/blurry pixels — I snap everything to a true pixel grid in code.
4. Every prompt ends with: *"16-bit pixel art, flat colors, no gradients, no anti-aliasing,
   outlines in medium blue, no black outlines, no text, no letters."* (abbreviated as **[pixel]** below)

## Backgrounds (2)

| File | Prompt |
|---|---|
| `bg/room-day.png` | Edit the reference: remove the princess and the whole mattress stack. Keep the room, window, candles, flowers, rug and the net canopy exactly as they are; the canopy now drapes around an empty space above the rug. [pixel] |
| `bg/room-night.png` | Edit `room-day.png`: same room at night — window shows dark blue sky, crescent moon and stars, candles lit with a warm glow, walls a deeper blue. Nothing else changes. [pixel] |

## Princess — moods are drawn in code

Her face is ~10×8 game pixels (eyes are 2 px), so moods are painted onto `sit-base.png` /
`sleep-base.png` in code: Perfect = ^ ^ eyes + blush + sparkles · Okay = base face ·
Restless = slanted brows + sweat drop + messy hair pixels · Awful = swirl eyes + eye bags +
crown tilted 1 px. Sleep moods: z's / sweat drops / open tired eyes / gloomy cloud.

| File | Prompt |
|---|---|
| `princess/sit-leg2.png` (optional) | Attach `sit-base.png`. "Edit this image: change ONLY her right leg — swung forward at the knee so the foot comes up and out. The left leg stays hanging straight down. Everything else exactly the same — face, hair, crown, dress, arms, position, size, flat #00FF00 background." |
| `princess/sleep-base.png` | Attach `sit-base.png`. "Using this same princess, make a sprite of her lying asleep on her side, eyes closed, calm, side view, as if lying on top of a mattress (don't draw the mattress). Full body, same size scale, centered, on a solid pure green #00FF00 background. Same design, colors and outline style. Bare feet. 16-bit pixel art, flat colors, no gradients, no anti-aliasing, outlines in medium blue, no black outlines, no text." |

## Not needed (drawn in code)

Mattresses, peas (small / big / bad), stack wobble, mood faces and effects, kaomoji bubble, UI.

## Optional

| File | What |
|---|---|
| `ui/streak-crown.png` | Tiny gold pixel crown with a star, on #00FF00 — for the streak counter |
| `bg/room-dusk.png` | Same room at sunset, for the bedtime transition |
