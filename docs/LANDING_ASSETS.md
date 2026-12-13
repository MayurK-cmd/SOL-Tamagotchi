# Landing page assets — generate & drop in

The landing page (signed-out home, `client/src/pages/SignIn.jsx`) is built
entirely from in-code SVG habitats/sprites, so it works with **zero** extra
assets. The three optional files below upgrade it when supplied — drop them
into `client/public/landing/` with these exact names and the page picks them
up automatically (each slot falls back to the SVG art until the file exists):

| File | Used for | Fallback today |
|---|---|---|
| `hero-art.png` | Hero banner | SVG pond habitat + egg sprite |
| `duel-arena.png` | Duel/escrow section | Two SVG habitats facing off |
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

## 1. `hero-art.png` (1920×1080)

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

## 2. `duel-arena.png` (1600×900)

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
