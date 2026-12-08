# Lessons

- **Don't push for commits on design work.** After each design round, report and ask design questions;
  only commit when the user says they're happy. (2026-12-08: "stop asking me to commit and push")
- **Never average pixel art when shrinking it.** Box-averaging AI "pixel art" whose grid doesn't line up
  smears edges into thousands of in-between colours. Palette-reduce first, then copy centre pixels.
- **Read the Less-AI Web Design Checklist before any UI work** (Obsidian `Web-Design/`).
- **Do chores myself.** If I can save/move/rename a file (e.g. the newest download in ~/Downloads), do it; only ask the user for what I can't do. (2026-12-08)

## 2026-12-08: pixel font on numbers
- I saw Pixelify's 5 misread as 8 in my own screenshots and blamed the screenshot instead of fixing it;
  the user then read 3:15 as "3:18". Rule: if I misread UI text, a user will too. Numbers and
  buttons use the rounded font; the pixel font is for names and headings only.

## 2026-12-08: "font" complaint was about case/consistency, not the typeface
- The user flagged "Tonight so far" vs "Done today" (caps vs not) and I swapped the whole UI to the body
  font. Rule: when a style complaint names specific elements, fix those elements; ask before
  changing the system-wide typeface.

## 2026-12-08: basics before polish
- Shipped clipped icon glyphs (footer padding squeezed 40px buttons), "pts" for a bad number,
  panel hugging the window edge, mixed-case labels. Rule: run the Pre-ship audit in
  Obsidian `Web-Design/UI Design Principles.md` and measure (contrast, target sizes, edges) in the
  browser before every design round.
