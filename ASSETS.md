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

## Round 3: wide room, bed on the right (2026-12-08) — ✅ done, both rooms in `bg/`

Why: the first room mixes pixel sizes and soft shading, so it can't be snapped as cleanly as the
princess; and a 16:9 room fills laptop screens without cropping the crown. The bed moves right so
the left third is free for the controls.

Use your generator's edit feature with the current `bg/room-day.png` attached. Ask for a **16:9**
image (e.g. 1536×864).

**room-day**
> Redraw this same pastel castle bedroom as a wide 16:9 scene in strict low-resolution pixel art:
> a 336×189 pixel canvas scaled up, every pixel the same size and perfectly square, all outlines
> exactly 1 pixel thick, flat colour fills only — no gradients, no soft shading, no anti-aliasing,
> no blur, no transparency effects. Maximum 16 colours: baby blues, white, cream, pale yellow,
> medium blue outlines. No black outlines. No text.
>
> Layout, left to right:
> - Left third: a calm, mostly plain wall (soft panelling or faint bricks), one wall candle, and the
>   little table with the flower vase low in the bottom-left corner. Keep it quiet — text will sit here.
> - Centre-right (centred about 62% of the way across): the gold crown ring near the ceiling and the
>   net canopy draping down both sides, tied with pale yellow bows, around an EMPTY space above the
>   rug. No bed, no mattresses, no princess. The empty space is about 30% of the image wide and runs
>   from about 20% down to the rug.
> - Far right: the big arched window with clouds, and a wall candle.
> - The rug sits under the empty space, its top edge about 88% of the way down.
>
> The net canopy is drawn with solid white 1-pixel lines over the wall colour, not see-through.

**room-night** (edit the new room-day)
> Same image at night: window shows dark blue sky, crescent moon and stars, candles lit with a warm
> glow drawn as flat pixel rings, walls a deeper blue. Same strict pixel grid, same 16-colour limit,
> nothing else moves.

**Check before sending:** zoom in — every square should be one flat colour with hard edges, and the
middle-right space under the canopy should be completely empty.

Save as `bg/room-day.png` / `bg/room-night.png` (keep the old ones as `bg/old-room-*.png` if you like).

Note: the room's pixels will be about twice the size of the princess's (the same as now). That keeps
the stack about 4× her height on screen. They'll be crisp, just chunkier — common in pixel games.

## Round 4: finer pixels (2026-12-08) — ✅ done

Day room done: "Palatial Canopy Bedroom in Pixel Art.png" → `bg/room-day.png`, grid 468×263, drawn at 1×.
Night room done: "Pixel-Art Royal Room at Night.png" → `bg/room-night.png`, on the day grid (lines up 0px). Older rooms kept as `bg/old2-room-*.png`.

Goal: room pixels the same size as the princess's (about 550 pixels across instead of 277), so the
room looks as fine and clean as her. Attach the current `bg/room-day.png` and use **edit**:

**room-day**
> Keep this exact image — same room, same layout, same colours, same positions of everything — but
> redraw it at twice the pixel resolution: every pixel half its current size (about 550 × 310 pixels
> across the whole image), outlines exactly 1 of these smaller pixels thick, so the arches, curtain
> lines and bows have smoother curves. Strict pixel art: perfectly square pixels on one even grid,
> flat colour fills, no gradients, no anti-aliasing, no blur, no soft glow. Maximum 16 colours.
> 16:9, export at the largest size available. No text.

**room-night** (edit the NEW room-day)
> Same image at night: window shows dark blue sky, crescent moon and stars, candles lit with a warm
> glow drawn as 2–3 flat rings of colour, walls a deeper blue. Same pixel grid and colour limit;
> nothing moves.

Check: zoom in on a curtain line — it should be one thin pixel wide, about half as thick as now.

## Optional: grumpy sitting sprite (for Awful nights)

Moods are already painted onto her face in code (Restless: slanted brows, sweat drop, messy hair;
Awful: swirl eyes, eye bags, tilted crown). This adds **body language** for Awful only: slumped,
arms crossed, no leg swing (grumpy people don't swing their legs), so no leg/face coordinates need
to match. Save as `princess/sit-grumpy.png`.

> Attach `princess/sit-base.png`. "Edit this image: same princess, same size, same position on the
> canvas, sitting the same way with legs hanging down side by side. Change her pose to grumpy after
> a terrible night: shoulders slumped, arms crossed, head tilted down a little, frizzy messy hair
> with a few strands sticking out, crown slightly crooked, heavy-lidded tired eyes with dark bags,
> small frown. Same design, colours and medium-blue outline style, bare feet. Flat pure green
> #00FF00 background. 16-bit pixel art, flat colours, no gradients, no anti-aliasing, no text."
