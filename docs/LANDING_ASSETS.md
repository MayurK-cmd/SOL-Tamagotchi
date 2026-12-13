# Landing page assets — generate & drop in

**Status (2026-12-13): all three assets supplied and integrated.** The
generated images arrived via `images/` and the trailer via `video/` at the
repo root; compressed web derivatives live in `client/public/landing/`
(`hero-art.webp` 176 KB, `duel-arena.webp` 180 KB, `demo.mp4` 4.3 MB @720p —
originals ~20 MB each stay local in the gitignored drop folders). The
landing page (signed-out home, `client/src/pages/SignIn.jsx`) is built
entirely from in-code SVG habitats/sprites as fallback, so it also works
with **zero** extra assets. Drop files into `client/public/landing/` with
these exact names and the page picks them up automatically (each slot falls
back to the SVG art until the file exists):

| File | Used for | Fallback today |
|---|---|---|
| `hero-art.webp` | Hero banner | SVG pond habitat + egg sprite |
| `duel-arena.webp` | Duel/escrow section | Two SVG habitats facing off |
| `demo.mp4` | "Watch it live" video | Fox habitat panel (no broken player) |

Already supplied (copied from `docs/screenshots/`): `pet-page.png`,
`duel-lobby.png`, `battle.png` — used in the screenshots strip and as the
video poster. No generation needed for those.

## Style lock (paste into every prompt)

> cozy pixel-art game illustration, 16-bit aesthetic, crisp pixels,
> pastel palette — cyan sky #55C5D9, soft clouds #A6E6E9, grass #B8D66E,
> lime device accents, dark green-grey outlines #293B36, pink #D85A9B and
> yellow #F2CB55 accents only, peaceful Tamagotchi handheld vibe,
> no text, no letters, no watermark, no UI elements, no photorealism

## 1. `hero-art.webp` (1920×1080)

Prompt:

```
Cozy pixel-art game landscape, wide 16:9: a small orange cat, a brown dog,
a green turtle and an orange fox standing together on a grassy meadow with
wildflowers, a pond in the middle distance, layered pine trees and soft
pixel clouds in a cyan sky. Tiny backpacks of glowing crypto coins at their
feet (gold coins, no symbols). Warm daylight, whimsical and cute,
cozy pixel-art game illustration, 16-bit aesthetic, crisp pixels,
pastel palette — cyan sky #55C5D9, soft clouds #A6E6E9, grass #B8D66E,
lime device accents, dark green-grey outlines #293B36, pink #D85A9B and
yellow #F2CB55 accents only, peaceful Tamagotchi handheld vibe,
no text, no letters, no watermark, no UI elements, no photorealism
```

## 2. `duel-arena.webp` (1600×900)

Prompt:

```
Cozy pixel-art game duel scene, wide 16:9: an orange cat on the left in a
sunny flower meadow facing an orange fox on the right in a moonlit rocky
wasteland with a full moon, both in playful battle stances, a small pixel
trophy cup and two glowing wager coin stacks between them, soft split
day/night lighting across the scene. Whimsical and cute, never violent,
cozy pixel-art game illustration, 16-bit aesthetic, crisp pixels,
pastel palette — cyan sky #55C5D9, soft clouds #A6E6E9, grass #B8D66E,
lime device accents, dark green-grey outlines #293B36, pink #D85A9B and
yellow #F2CB55 accents only, peaceful Tamagotchi handheld vibe,
no text, no letters, no watermark, no UI elements, no photorealism
```

## 3. `demo.mp4` (record, don't generate)

A screen recording of the real app is far more convincing to judges than AI
video — record at 1080p, ≤3 minutes, following the script in
`docs/SUBMISSION_CHECKLIST.md` §5 (connect → hatch → slots → care → duel →
Solscan settle → how-it-works). Export MP4 (H.264), keep it under ~50 MB,
save as `client/public/landing/demo.mp4`. The landing page detects it
automatically and swaps the fallback panel for the player (poster =
`battle.png`).

If you generate an AI B-roll clip instead, prompt: "cozy pixel-art meadow
with a cat and fox pets bobbing idly, clouds drifting, 10 seconds, loopable,
no text" — but prefer the real recording for the submission video link.

---

## Google Flow (Veo) prompt pack — 5-second scenes

Flow clips max out around 5s, so the trailer is built as short locked-off
scenes to stitch together (in Flow's editor, CapCut, or send the clips back
and they'll be stitched into `demo.mp4`). Generate **2 takes per scene** and
pick the steadiest — pixel art warps when the camera moves, so every prompt
pins a **static camera**. Use **Frames/IImage-to-Video** where possible:
generate the first frame with the image prompt, then paste the motion line.

**Style suffix — append to EVERY prompt:**

```
cozy pixel-art game world, 16-bit aesthetic, crisp visible pixels, pastel
palette: cyan sky #55C5D9, grass #B8D66E, dark green-grey outlines #293B36,
pink and yellow accents only, cute whimsical Tamagotchi vibe, static locked-off
camera, no text, no letters, no numbers, no watermark, no UI, no photorealism,
avoid extra characters, avoid distorted limbs, avoid camera movement
```

### Scene 1 — Hero meadow (loopable ambience)

Image: `wide pixel-art meadow, pond, pine trees, four small pets (orange cat, brown dog, green turtle, orange fox) standing in a row on the grass, cyan sky with pixel clouds`
Motion: `pets idle-bob and blink gently, clouds drift slowly sideways, flowers and grass tufts sway, pond surface shimmers, leaves fall softly — calm loopable ambience`

### Scene 2 — Egg hatch

Image: `single cream pixel egg with orange spots sitting in grass flowers at the edge of a pond, centered, cyan sky`
Motion: `egg wobbles side to side, a crack zigzags across the shell, shell pieces pop off and a tiny orange pixel cat bursts out shaking off shell bits, then bounces happily once`

### Scene 3 — Feeding time

Image: `happy orange pixel cat and brown pixel dog sitting on grass looking up at falling glowing gold coins, sparkles in the air`
Motion: `gold coins rain down gently, pets munch with happy bobbing heads, small pixel hearts float up, sparkles twinkle — cute and gentle`

### Scene 4 — Care & rest (optional beat before the duel)

Image: `sleeping green pixel turtle under a big tree at dusk, pink pixel Z letters floating up, fireflies`
Motion: `turtle breathes slowly in sleep, Z letters float up and fade, fireflies blink, tree leaves sway very gently`

### Scene 5 — Duel clash (signature shot)

Image: `split scene: orange pixel cat in sunny meadow on the left facing an orange fox in a moonlit rocky wasteland on the right, full moon, glowing pixel trophy cup floating between them`
Motion: `cat and fox playfully dash toward each other, meet in the middle with a starburst pixel impact sparkle, bounce back to their starting spots bouncing in battle stances — playful sparring, never violent, no damage`

### Scene 6 — Victory

Image: `happy orange pixel fox holding a gold pixel trophy overhead on a rocky hill under full moon, confetti pixels in the air`
Motion: `fox bounces joyfully holding the trophy up, pixel confetti rains down, stars sparkle — celebratory loopable victory dance`

### Assembly

Stitch order: **1 → 2 → 3 → 5 → 6** (insert 4 before 5 for a calmer beat) =
25–30s trailer. Export 1080p MP4 named `demo.mp4` into
`client/public/landing/`, or send the individual `scene1.mp4`…`scene6.mp4`
clips and they will be stitched + pushed. Keep total length short — the
3-minute submission video should still be a real screen recording (§3
above); this generated trailer is for the landing page slot.
