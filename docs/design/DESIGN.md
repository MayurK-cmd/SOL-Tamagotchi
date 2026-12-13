# Token Tots — Product & Interface Design Specification

> **Purpose:** This document is the visual, interaction, and implementation source of truth for the Token Tots frontend. It translates the supplied visual references and the current React application into a coherent design system that an engineer or coding agent can implement without inventing a different product.
>
> **Product premise:** Token Tots is a cozy pixel-art virtual-pet game whose creatures are affected by real cryptocurrency market data. The player cares for a pet; the market is the invisible game engine behind its condition. The experience must feel like a small living world first and a crypto utility second.

---

## 1. Design direction

### 1.1 The intended feeling

Token Tots should feel like opening a beloved handheld virtual-pet toy and discovering that its little world has continued living while you were away.

The two supplied references establish two complementary layers:

1. **The handheld device / Tamagotchi layer** — pastel lime body, inset status screen, chunky physical controls, pixel type, compact status readouts, small icons, and a tactile toy-like interface.
2. **The habitat / game-world layer** — wide pixel-art scenery, soft cyan sky, layered clouds, forest, water, grass, flowers, small creatures, and a sense of depth and quiet movement.

These are not two competing styles. The habitat is the world the pet lives in; the handheld-inspired UI is the frame through which the player cares for it.

### 1.2 Design principles

- **Pet first, market second.** The pet and its habitat own the visual hierarchy. Prices and charts explain the pet's condition; they must not turn the product into a trading terminal.
- **A world, not a dashboard.** Every major screen should feel like a place in the game. Avoid generic SaaS cards stacked on a blank background.
- **Soft and playful, not childish clutter.** Use a small, disciplined palette, clear hierarchy, restrained pixel decoration, and generous breathing room.
- **Pixel art must be intentional.** Use crisp, consistent pixel assets. Do not mix emoji pets, photorealistic images, vector mascots, and unrelated pixel-art styles.
- **Tactile controls.** Buttons should feel like physical toy controls: clear silhouettes, borders, subtle highlights/shadows, and satisfying pressed states.
- **Readable at a glance.** Health, mood, stage, satiety/food, and market influence should be immediately understandable without reading paragraphs.
- **Market data is a game mechanic.** Present token performance as food quality, energy, weather, or world conditions. Avoid trading language such as buy/sell/portfolio unless a future feature truly requires it.
- **Honest feedback.** Distinguish live, stale, loading, unavailable, and illustrative data. Never imply a value is live when it is not.

### 1.3 What Token Tots is not

Do not style the product as:

- A dark cyberpunk terminal or neon DeFi dashboard.
- A conventional fintech portfolio with rows of tickers and candlestick charts as the main content.
- A generic admin panel with white cards, purple primary buttons, and empty whitespace.
- A mobile-only Tamagotchi clone stretched to desktop without rethinking the habitat layout.
- A collage of unrelated pixel-art packs or random emoji.

---

## 2. Visual language

### 2.1 Overall art direction

**Keywords:** cozy, nostalgic, pastoral, pixel-art, handheld, tiny-world, collectible, tactile, gentle, alive.

The supplied references use a bright outdoor palette. Preserve that warmth. The environment should be the most colorful region of the screen, while the surrounding interface remains quieter and more functional.

Use a deliberate pixel scale. Sprites and environment tiles should have visible pixel edges at their native scale. If an asset must be enlarged, use nearest-neighbor rendering (`image-rendering: pixelated`) rather than smooth interpolation. Do not apply blur, glassmorphism, or soft shadows to the pixel-art itself.

### 2.2 Suggested color tokens

The values below are implementation starting points derived from the supplied references, not values already present in the codebase. Tune them against the final art assets while keeping the same relationships and contrast.

| Token | Suggested value | Role |
|---|---:|---|
| `--sky` | `#55C5D9` | Main habitat sky / outdoor backdrop |
| `--sky-light` | `#A6E6E9` | Clouds, atmospheric highlights |
| `--water` | `#258F9C` | Lakes, ponds, water details |
| `--leaf` | `#4E9866` | Trees and foliage |
| `--grass` | `#B8D66E` | Main ground / habitat foreground |
| `--grass-light` | `#D5E88B` | Sunlit ground and soft panels |
| `--device` | `#C9DE91` | Handheld-inspired outer surface |
| `--device-shadow` | `#A6C36D` | Device depth and inset edges |
| `--screen` | `#D3D9B8` | LCD-like pet status panel |
| `--screen-ink` | `#454D37` | Pixel text and icons on screen |
| `--ink` | `#293B36` | Primary interface text |
| `--muted-ink` | `#66766A` | Secondary labels |
| `--panel` | `#F0F0D8` | Light content panels |
| `--panel-edge` | `#A8B77A` | Panel outlines |
| `--accent-pink` | `#D85A9B` | Main toy controls / playful accent |
| `--accent-yellow` | `#F2CB55` | Coin, food, reward, highlight |
| `--health` | `#69A85B` | Healthy / positive state |
| `--warning` | `#D69A42` | Caution / declining state |
| `--danger` | `#C65B58` | Critical / dead state |

#### Color usage rules

- Sky cyan, grass green, and device lime establish the identity.
- Pink is a small accent for controls, selected states, and special actions; it should not become the entire page background.
- Yellow is reserved for food, rewards, coins, and small points of attention.
- Health colors must always be paired with a label, icon, or text; do not communicate state by color alone.
- Use dark green-gray ink rather than pure black for most text.
- Avoid large gradients. The references are pixel-art scenes with relatively flat color regions. A subtle gradient may be used behind a non-pixel UI panel, never as a replacement for the habitat art.

### 2.3 Typography

Use two complementary typographic roles:

1. **Pixel display / game typography:** compact pixel font for device readouts, pet stats, stage labels, counters, and small game-like annotations.
2. **Readable UI typography:** a clean sans-serif for instructions, forms, longer descriptions, navigation, and accessibility-critical text.

Suggested font pairing:

- Pixel: `Press Start 2P`, `Silkscreen`, or `VT323` (choose one family for the product; do not mix several pixel fonts).
- UI: `Nunito`, `Atkinson Hyperlegible`, or system sans-serif.

Recommended hierarchy:

| Role | Treatment |
|---|---|
| Page / habitat title | Friendly UI sans, bold, medium-large |
| Pet name | Pixel display or bold UI sans; visually prominent |
| LCD stats | Pixel font, compact, consistent line-height |
| Body / helper text | UI sans, regular, comfortable line-height |
| Buttons | UI sans or pixel font; use pixel font only for short labels |
| Tiny metadata | UI sans, never so small that it becomes decorative noise |

Do not set all interface text in a pixel font. Long text in pixel fonts is hard to scan and makes the interface feel like a mockup rather than a usable product.

### 2.4 Borders, shadows, and surfaces

- Use clear 1–2px outlines around toy-like panels and controls.
- Prefer layered borders and inset edges over large blurry drop shadows.
- The pet stats panel should resemble a slightly recessed monochrome LCD: muted sage background, darker inner border, light outer highlight, pixel text.
- Habitat artwork should be edge-to-edge within its scene frame, with minimal framing.
- Cards should be used sparingly. A card is justified for a distinct tool or information group, not every single data point.
- Avoid glassmorphism, translucent dark overlays, and excessive rounded SaaS cards.

### 2.5 Shape language

- Habitat: organic silhouettes, uneven pixel edges, layered natural shapes.
- Device: rounded rectangular shell, inset screen, tactile oval/circular controls.
- UI panels: rounded corners, but not every element needs a pill shape.
- Buttons: chunky and physical, with visible hover/focus/pressed/disabled states.
- Icons: pixel-art where possible; otherwise use one consistent simple icon set. Do not combine multiple unrelated icon styles.

---

## 3. Layout and responsive behavior

### 3.1 Primary composition

The main pet experience should use a **habitat-first composition**:

1. A slim global header for the Token Tots identity and wallet connection.
2. A large habitat scene containing the pet as the focal point.
3. A compact status / LCD panel overlapping or immediately below the habitat.
4. A control / action area for feeding, pet collection, and scenes.
5. A market-food area showing the selected token basket and its influence on the pet.

The habitat should occupy the largest visual area on the pet screen. On desktop, it can sit beside a compact side panel; on mobile, it becomes a full-width scene with the status and actions below it.

### 3.2 Desktop

- Use a centered application frame with a comfortable maximum width (roughly 1100–1280px).
- Keep the header shallow; do not let navigation consume the hero area.
- Give the habitat a wide landscape aspect ratio. It should read as a game scene, not a banner ad.
- Place pet stats in a compact panel adjacent to or below the scene. Do not force the user to scroll to discover health and mood.
- Use a two-column layout below the habitat when appropriate: token food / market influence on one side, pet details / activity on the other.
- Preserve negative space around the pet. The environment can be detailed, but the interface should not be crowded.

### 3.3 Mobile

- Treat the mobile experience as the primary handheld form factor, not simply a compressed desktop page.
- Use full-width habitat art with a controlled aspect ratio; avoid cropping the pet or important environmental objects.
- Keep the pet name, stage, health, and mood visible immediately below or overlaid in a high-contrast panel.
- Convert action controls into a compact bottom action row or stacked toy-control group.
- Token food cards should become a horizontal scroll row or compact stacked list, not tiny desktop columns.
- Ensure touch targets are at least 44×44 CSS pixels even if their visual artwork looks smaller.
- Keep the wallet action accessible in the header, but do not allow the wallet button to dominate the screen.

### 3.4 Breakpoints

Use the following as starting points and adapt to the actual component layout:

- Small mobile: `< 480px`
- Large mobile / small tablet: `480–767px`
- Tablet: `768–1023px`
- Desktop: `>= 1024px`

Do not rely on breakpoint-only fixes for layout problems. Components should naturally flex, wrap, and maintain readable widths.

---

## 4. Global application shell

### 4.1 Header / navigation

Current implementation: `src/components/Nav.jsx` renders a white horizontal bar with a Token Tots wordmark and Solana `WalletMultiButton`.

Target design:

- Use a compact header that feels like the top label strip of a handheld game, not a conventional SaaS navbar.
- Brand at left: small mascot/egg/coin mark + `Token Tots` wordmark.
- Wallet connection at right: compact button with wallet icon and shortened public key when connected.
- Keep the header background consistent with the outer device / page surface. A thin border or subtle inset line is acceptable.
- The wallet button must retain the existing Solana wallet-adapter behavior. Restyle the existing component rather than replacing its connection logic.
- On narrow screens, prevent the wallet button from wrapping over the logo; shorten the label or use a compact wallet presentation.

### 4.2 Loading state

Current implementation: `src/App.jsx` displays plain `Loading…` text.

Target design:

- Use a small egg / loading creature animation in a quiet habitat scene.
- Copy should be short: `Waking up your little world…` or `Loading your habitat…`.
- Avoid a full-screen spinner unless the app is waiting on a blocking wallet or session operation.
- Respect reduced-motion preferences; provide a static version.

### 4.3 Navigation model

The current app has routes `/`, `/hatch`, and `/pet/:id`. Keep the route model unless the product scope changes. Navigation labels can be introduced visually without inventing routes that do not exist yet.

Suggested future navigation destinations (only wire them when implemented):

- Habitat / Home
- Pet collection
- Scenes
- Arena (coming soon / disabled until implemented)

Do not create dead links or clickable-looking controls with no behavior.

---

## 5. Screen specifications

## 5.1 Sign-in / wallet connection (`src/pages/SignIn.jsx`)

### Purpose
Let a player connect a Solana wallet and sign a message to establish a session. This should feel like entering the game world, not signing into a finance platform.

### Layout
- Use a welcoming pixel-art opening scene: a small habitat, a closed egg, or a tiny creature waiting near a nest.
- Place the product title and one-line premise in a readable panel.
- Primary action: `Connect wallet` using the existing wallet adapter button.
- Supporting line should explain the trust model plainly: wallet ownership is verified with a signature; the app does not need the seed phrase.
- Keep technical details secondary; do not expose nonce or signature implementation details in the main UI.

### Visual hierarchy
1. Pet / egg / world illustration.
2. `A little world that lives with the market.` (or equivalent concise product statement).
3. Wallet connect action.
4. Short privacy / security reassurance.

### States
- Disconnected: show invitation and connect action.
- Wallet connected, signing: show `Checking your wallet…` with a calm loading state.
- Signature rejected: show a human-readable message and allow retry.
- Authentication failed: show a clear error; do not leave the user in a silent failure state.
- Authenticated: continue to the home / pet screen.

Current code logs sign-in errors to the console only. A visible error state should be added when implementing the design; do not silently swallow a user-facing failure.

## 5.2 Home / no-pet state (`src/pages/Home.jsx`)

### Purpose
Give a first-time player a clear path to hatch their first pet.

### Empty state
The current page is a heading, one sentence, and a purple button on an otherwise blank background. Replace that with a complete onboarding moment:

- A welcoming habitat scene with a visible egg / nest.
- A concise headline such as `Your world is waiting`.
- One short sentence explaining that the player can hatch a pet and choose the crypto tokens that feed it.
- A prominent tactile action: `Hatch your pet`.
- A small preview of the lifecycle: Egg → Baby → Teen → Adult.

Do not overwhelm new users with the full token picker before a pet exists. The next step is hatching.

### Existing-pet state
The current home page only shows `Your pet` and a button linking to the pet. Instead, make the pet itself visible:

- Habitat preview with the current pet sprite.
- Pet name, stage, mood, health.
- A concise market pulse summary based on the selected token basket, if data is available.
- Main action: `Visit [pet name]`.
- If data is stale or unavailable, say so instead of presenting stale values as live.

## 5.3 Hatch pet (`src/pages/HatchPet.jsx`)

### Purpose
Make choosing and naming a creature feel like a small ceremony.

### Layout
- Use a contained scene with the egg / species previews.
- Show species as illustrated selection tiles, not a plain HTML `<select>`.
- Each tile should include the species name, sprite preview, and selected state.
- Pet name input should look like a small label/nameplate or paper tag.
- Main action: `Hatch [name]` or `Hatch your pet`.
- Explain that the player can choose food tokens after hatching.

### Current species
The frontend currently exposes `blob`, `cat`, `frog`, and `ghost` in `HatchPet.jsx`. Preserve these identifiers and their backend compatibility. The art can be redesigned, but do not silently rename the species values in API payloads.

### Interaction states
- Default species selection.
- Selected species: clear border / inset highlight and small selection marker.
- Name empty: inline validation near the input.
- Submitting: button disabled with `Hatching…` and a subtle egg animation.
- API error: visible, actionable error text.
- Success: transition to the pet page with a short hatch reveal if practical.

## 5.4 Pet habitat / pet detail (`src/pages/PetPage.jsx`)

### Purpose
This is the core product screen. It should be the most polished, most visually distinctive screen in the application.

### Above-the-fold composition

**A. Habitat scene**

- A large pixel-art environment fills the hero region.
- The pet sprite is the central subject and should be visually distinct from the background.
- The habitat can change by scene / environment in a future feature; for now, use a consistent default environment.
- Add small environmental details (cloud movement, water shimmer, fireflies, swaying grass) only when assets and performance allow.
- Pet animation should be subtle and state-aware: idle bob, blink, small reaction, or tired posture. Do not make the pet constantly bounce.

**B. Pet identity strip**

- Pet name.
- Stage badge: Egg / Baby / Teen / Adult (or the exact backend stage values mapped to friendly labels).
- Mood indicator and short mood copy.
- Age if the API provides it. Do not fabricate an age field if it is not available.

**C. LCD status panel**

Use the first reference's compact LCD language:

- Health as a clear percentage plus a horizontal meter or heart indicators.
- Mood as icon + text (happy, calm, sad, sick).
- XP as progress toward the next stage / level.
- Satiety / food status only if the backend provides a real value. The reference includes satiety, but the current frontend code does not show a satiety property; do not invent a value or imply the system currently tracks it.
- Use pixel typography for short stat labels and values.

**D. Pet controls**

The reference suggests physical buttons. Translate them into accessible web controls:

- `Food` / `Tokens`: opens or focuses the token selection area.
- `Scenes`: only enable when scene selection exists; otherwise show a non-interactive `Coming soon` label.
- Additional controls such as pet collection, inventory, or settings should only be added when there is a real interaction behind them.

### Market / food section

The current `TokenPicker.jsx` searches CoinGecko, allows up to three tokens, and saves the selection. The pet page also renders available token data including price and 24h change.

Target presentation:

- Label the area `Food basket`, `Favorite food`, or `What your pet eats` rather than `Portfolio`.
- Display selected tokens as small collectible food cards with token symbol, token name (when available), and market change.
- Positive change can be presented as an energetic / nourishing signal; negative change as a sour / low-energy signal. Avoid implying a token purchase or sale.
- Clearly communicate the basket's effect on the pet only to the extent supported by the backend engine.
- Keep CoinGecko attribution visible in a low-emphasis footer.

### Pet status states

The current code uses moods `happy`, `calm`, `sad`, and `sick`; pet status can be `dead`; health and XP are rendered as bars.

Design all supported states:

| State | Pet presentation | UI treatment |
|---|---|---|
| Happy | Upright, bright eyes, lively idle | Positive / healthy indicator; warm copy |
| Calm | Relaxed neutral idle | Neutral indicator; quiet copy |
| Sad | Lower posture / subdued face | Muted expression; explain that the food basket is down if data supports it |
| Sick | Weak posture / visibly unwell but not graphic | Warning state; make low health obvious |
| Dead | Still / memorial state; no cheerful idle | Clear death explanation using `deathReason`; disable misleading care actions if the backend disallows them |
| Loading | Placeholder sprite / gentle shimmer | Do not show zero values as real stats |
| Data unavailable | Preserve last known state only if timestamp is shown | Mark data stale / unavailable |

Do not rely on emoji face overlays as the final pet art. `PetSprite.jsx` currently uses emoji placeholders for `blob`, `cat`, `frog`, and `ghost`; replace these with a consistent sprite set while preserving the component's species/mood input contract or explicitly updating all consumers.

### Refresh behavior

The current `PetPage.jsx` polls `/api/pets/:id` every 5 seconds, while the product description says the server's pet engine refreshes market-derived state minute-by-minute and the current UI copy says stats refresh every 5 minutes. The interface must not imply a faster market update than the backend provides.

- Separate **UI refresh / data fetch time** from **market calculation time**.
- Show `Last market update` using the actual backend timestamp, if available.
- If the page polls every few seconds, avoid animating the entire page or making the data appear to change every few seconds.
- Add a small freshness indicator: `Updated just now`, `Updated 4 min ago`, or `Market data delayed` based on timestamps.
- Do not claim real-time pricing if the CoinGecko data is cached or rate-limited.

## 5.5 Token selection / food picker (`src/components/TokenPicker.jsx`)

### Purpose
Let the player choose up to three crypto tokens that become the pet's food basket.

### Layout
- Search field with a pixel / toy-inspired search affordance.
- Search results as compact token rows/cards with name, symbol, and logo if supplied by the API.
- Each result has an `Add food` action.
- Selected food basket is always visible, with a maximum of three slots.
- Each selected token can be removed.
- Main save action: `Save food basket`.

### Interaction rules
- Show the `0/3`, `1/3`, `2/3`, `3/3` selection count.
- When full, disable adding more tokens and explain `Your pet can only have 3 favorite foods`.
- Prevent duplicates, as the current code already does.
- Show search loading, empty results, network error, and save success / failure states.
- Do not show a raw error only as an unstyled paragraph.
- Keep the selected list intact if a search request fails.
- On save, disable the action and show a short progress label.

### Important data boundary
The current client sends token objects containing `id`, `symbol`, `chain: 'solana'`, and `address: ''`. Preserve the API payload shape unless the backend contract is changed deliberately. Do not infer that every CoinGecko search result is a Solana-native token just because the current client payload sets `chain` to `solana`; the UI should not make unsupported chain claims.

## 5.6 Attribution

Current implementation: `src/components/Attribution.jsx` links to CoinGecko.

Keep attribution visible but unobtrusive. It should not compete with the pet. Use a small readable footer line such as `Market data by CoinGecko` with the existing external link behavior.

---

## 6. Pixel-art asset requirements

### 6.1 Pet sprite set

Create or source a coherent sprite family for the supported species:

- Blob
- Cat
- Frog
- Ghost

For each species, plan the following states where feasible:

- Idle (front / three-quarter view)
- Blink or subtle idle variation
- Happy
- Calm / neutral
- Sad
- Sick
- Dead / memorial (if death is a terminal state)
- Stage variants for Egg, Baby, Teen, Adult if the game engine supports meaningful stage-specific visuals

Do not create an enormous sprite matrix before the core screen works. Start with one polished idle sprite per species and the most important mood variations. Add stage evolution once the backend stage transitions are verified.

### 6.2 Habitat scenes

Initial scene: a peaceful outdoor clearing inspired by the second reference.

Recommended layers:

1. Sky and distant cloud layer.
2. Distant hills / tree silhouettes.
3. Midground trees, pond, or structures.
4. Foreground grass, flowers, stones, reeds, and small decorative objects.
5. Pet sprite.
6. Optional foreground occlusion (grass blades / leaves) for depth.

Keep the pet readable against every layer. Provide a small shadow or ground contact cue so it does not look like it is floating.

### 6.3 Asset consistency

All assets should share:

- Similar pixel density and apparent pixel size.
- Consistent outline strategy (dark outline or selective outline, not random per sprite).
- Consistent light direction.
- Consistent palette saturation.
- Similar level of detail.

Avoid combining a highly detailed 16-bit environment with a tiny 8-bit pet or a smooth vector UI icon. If multiple asset sources are used, recolor / redraw them into one coherent style.

### 6.4 Asset handling in CSS

For pixel art images and sprite sheets:

```css
.pixel-art {
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
```

Use `object-fit: cover` only when cropping is safe. For pet sprites and important characters, prefer `contain`. Do not stretch sprites non-uniformly.

### 6.5 Asset licensing

Track source and license for every external sprite, background, icon, and font. Keep attribution requirements. Do not copy reference artwork directly into the product unless the owner/license permits it; use the references for visual direction, not as an assumption of reuse rights.

---

## 7. Motion and interaction design

Motion should make the world feel alive without becoming distracting or harming readability.

### 7.1 Recommended motion

- Pet idle: very subtle 2–4px bob or a 2-frame idle cycle.
- Blink: occasional short blink, not synchronized across all pets.
- Grass / leaves: slow, low-amplitude sway if the art supports it.
- Water: subtle looping pixel shimmer.
- Clouds: very slow background movement; optional.
- Hatch: short egg wobble, crack, reveal, then settle.
- Button press: 1–2px downward movement and shadow reduction.
- State change: brief reaction animation when mood or stage changes.

### 7.2 Motion constraints

- Never animate health bars continuously unless the value actually changes.
- Do not shake the pet for normal negative market movement. Reserve strong effects for major state transitions.
- Avoid flashing red, rapid pulsing, or constant particle effects.
- Respect `prefers-reduced-motion` and provide static alternatives.
- Keep animations lightweight; do not add a heavy game engine for simple CSS / sprite animation.

### 7.3 Feedback language

Use short, warm, non-financial copy:

- Positive: `Your pet is feeling great!`
- Neutral: `A quiet day in the habitat.`
- Negative: `Your food basket has had a rough day.`
- Low health: `Your pet needs attention.`
- Stale data: `Market update is taking a little longer.`
- Token saved: `Food basket saved!`
- Hatch success: `A new little friend!`

Do not promise that the user can heal or revive a pet unless the backend actually supports that action.

---

## 8. Component and code architecture guidance

The current frontend is a React 18 + Vite application using React Router and Solana wallet-adapter. Keep the existing stack and API layer. The design refresh should not require a framework migration.

### 8.1 Existing component map

| File | Current responsibility | Design direction |
|---|---|---|
| `src/App.jsx` | Session gate and route selection | Keep route/session behavior; add designed loading shell |
| `src/components/Nav.jsx` | Brand + wallet button | Restyle as compact game header |
| `src/components/PetSprite.jsx` | Emoji species and mood display | Replace emoji with consistent pixel sprites |
| `src/components/StatBar.jsx` | Generic stat bar | Create themed LCD stat meter with accessible value |
| `src/components/TokenPicker.jsx` | Search, add/remove, save up to 3 tokens | Redesign as food inventory / collectible selector |
| `src/components/Attribution.jsx` | CoinGecko attribution | Keep, restyle as quiet footer |
| `src/pages/SignIn.jsx` | Wallet sign-in | Habitat-based welcome / connect screen |
| `src/pages/Home.jsx` | Empty state or link to pet | Full home / pet preview experience |
| `src/pages/HatchPet.jsx` | Name + species form | Illustrated species selection and hatch ceremony |
| `src/pages/PetPage.jsx` | Pet status, stats, food picker | Core habitat screen |
| `src/hooks/useSession.js` | `/api/me` session state | Preserve behavior; surface errors only where relevant |
| `src/lib/api.js` | Fetch wrapper with credentials | Preserve API contract; improve error display at component level |
| `src/index.css` | Global styles | Replace generic defaults with tokens and responsive system |

### 8.2 Suggested component decomposition

As the UI grows, split the pet page into focused presentation components. Suggested structure (not mandatory if the implementation remains small):

```text
src/
  components/
    AppHeader.jsx
    HabitatScene.jsx
    PetSprite.jsx
    PetIdentity.jsx
    PetStatusPanel.jsx
    StatMeter.jsx
    PetControls.jsx
    FoodBasket.jsx
    TokenPicker.jsx
    TokenFoodCard.jsx
    MarketPulse.jsx
    LoadingHabitat.jsx
    ErrorNotice.jsx
    Attribution.jsx
  pages/
    SignIn.jsx
    Home.jsx
    HatchPet.jsx
    PetPage.jsx
  styles/
    tokens.css
    components.css
```

Do not create abstractions solely to match this tree. Extract a component when it has a distinct visual responsibility, meaningful state, or reuse.

### 8.3 CSS strategy

- Define design tokens as CSS custom properties in `src/index.css` or a dedicated token file.
- Use semantic class names (`.habitat-scene`, `.pet-status-panel`, `.food-basket`, `.species-option`) rather than styling every element inline.
- Avoid accumulating one-off inline styles in JSX. The current code uses many inline styles; migrate repeated visual patterns into reusable classes.
- Keep global selectors minimal. Do not style every `button`, `input`, and `h1` globally in ways that prevent component-level variants.
- Use explicit variants such as `.button--primary`, `.button--secondary`, `.button--toy`, `.stat-meter--health`.
- Keep layout responsive with grid / flex and sensible `min-width: 0` behavior.

### 8.4 Data and state integrity

Visual redesign must not change backend behavior by accident:

- Keep existing API paths and request payloads unless intentionally coordinated with backend changes.
- Keep wallet connection and message-signature authentication intact.
- Do not put CoinGecko API credentials in the browser.
- Do not invent properties absent from the API response. In particular, satiety and age are visible in the inspiration image but are not currently rendered / confirmed by the inspected frontend contract.
- Distinguish pet refresh polling from market-engine refresh cadence.
- Preserve error and loading states rather than replacing them with static mock data.
- Use mock values only in explicitly labeled design previews, never in production UI.

---

## 9. Accessibility and usability

A playful interface still needs to be usable.

- All buttons and inputs must have visible focus states.
- Species tiles must be keyboard selectable and expose selected state to assistive technology.
- The wallet connection control must remain keyboard accessible.
- Do not use color alone to indicate health, mood, or market direction.
- Maintain readable contrast for text on the LCD panel and habitat overlays.
- Provide labels for icon-only controls.
- Use semantic buttons for actions and links for navigation.
- Provide descriptive alt text for meaningful pet / habitat images; decorative layers should use empty alt text or CSS backgrounds.
- Ensure touch targets are at least 44×44 CSS pixels.
- Avoid excessive pixel-font use for body text.
- Respect reduced motion.
- Announce important asynchronous feedback (save success, authentication failure, hatch success) through an appropriate live region where needed.

---

## 10. Content and naming

Use friendly game language while keeping technical meaning clear.

| Current / generic wording | Preferred player-facing wording |
|---|---|
| Hatch a pet | Hatch your pet |
| Tokens | Food basket / Favorite food |
| Search CoinGecko tokens | Find food for your pet |
| Save tokens | Save food basket |
| Your pet | Your little friend / Your pet |
| Stage | Growth stage |
| XP | Growth / XP |
| Last updated | Last market update |
| Mood | Mood |
| Health | Health |

Do not hide the underlying crypto relationship. A short explanatory label should make it clear that token market performance influences the pet. The language should be playful, not misleading.

---

## 11. Screen-by-screen acceptance criteria

A design implementation is considered aligned when the following are true.

### Global
- [ ] The visual identity is consistently cozy, pastel, pixel-art, and handheld-inspired.
- [ ] The habitat and pet are more visually prominent than crypto metrics.
- [ ] Pixel art uses consistent density, palette, and outline treatment.
- [ ] The header is compact and the wallet button remains functional.
- [ ] All screens have designed loading, empty, error, and disabled states where relevant.
- [ ] Mobile layouts feel intentional rather than compressed desktop layouts.

### Sign-in
- [ ] The user sees a welcoming game-world scene.
- [ ] Wallet connection is the clear primary action.
- [ ] The signature-based authentication behavior remains unchanged.
- [ ] Authentication errors are visible and recoverable.

### Home
- [ ] New users see an inviting egg / hatch empty state.
- [ ] Existing users see a meaningful pet preview and can enter the pet page.
- [ ] No blank generic page remains.

### Hatch
- [ ] All four current species are selectable through illustrated tiles.
- [ ] Name validation is clear.
- [ ] Loading and API error states are designed.
- [ ] Existing species identifiers and API payload remain compatible.

### Pet page
- [ ] A large habitat scene is the hero.
- [ ] Pet name, stage, mood, and health are quickly scannable.
- [ ] Health and XP values reflect API data, not hardcoded examples.
- [ ] Happy, calm, sad, sick, dead, loading, and stale-data states are visually distinct.
- [ ] The food basket clearly supports up to three tokens.
- [ ] CoinGecko attribution remains present.
- [ ] The UI accurately labels the time of the last market update.

### Token picker
- [ ] Search, add, remove, max-three limit, and save all work.
- [ ] Loading, empty, error, full, and saved states are clear.
- [ ] Existing request payload shape is preserved.

---

## 12. Implementation priorities

Implement in this order. Do not spend time polishing secondary screens while the core pet experience is still a generic form.

### P0 — Establish the identity
1. Replace generic global CSS with the color, typography, surface, border, and spacing tokens.
2. Redesign the app shell and header.
3. Build the habitat scene container and integrate one coherent background asset.
4. Replace emoji pet placeholders with a consistent first sprite set.

### P1 — Make the core loop feel like a game
5. Redesign the pet status panel in the LCD / handheld style.
6. Redesign the token picker as a food basket.
7. Add mood and health state variations.
8. Add loading, error, and stale-data treatments.

### P2 — Complete onboarding
9. Redesign sign-in as a game-world welcome screen.
10. Redesign the home empty state.
11. Redesign species selection and the hatch transition.

### P3 — Polish
12. Add restrained habitat motion.
13. Improve responsive layouts and keyboard/touch interaction.
14. Add scene / collection / arena entry points only when those features are implemented.

---

## 13. Instructions for coding agents

When implementing this design:

1. Read this file before changing UI code.
2. Inspect the existing components and preserve their API behavior.
3. Treat the two supplied references as art-direction references: handheld toy UI + cozy pixel-art habitat.
4. Do not replace the design with a dark dashboard, glassmorphism, neon cyberpunk styling, or generic SaaS cards.
5. Do not use emoji as final pet artwork. Emoji may be used temporarily during development only.
6. Do not invent backend fields, game mechanics, routes, or actions. If a visual reference implies a feature that the current API does not support, mark it as future-facing or omit it.
7. Use real data in production UI. Clearly label any fixture or placeholder data.
8. Keep the pet as the primary focal point and market data as supporting context.
9. Keep the UI responsive and accessible.
10. After implementation, run the existing Vite build (`npm run build`) and fix any errors introduced by the UI changes.

### Final design test

Ask this question when reviewing every screen:

> Does this feel like a tiny pixel-art world that happens to be powered by crypto markets, or does it feel like a crypto dashboard with a pet pasted onto it?

Only the first direction is correct.

---

## 14. Source-grounded notes and current limitations

This specification was written from the supplied two visual references and the uploaded frontend source archive.

Observed in the archive:

- React 18 + Vite frontend.
- React Router routes: `/`, `/hatch`, `/pet/:id`.
- Solana wallet-adapter with Phantom and Solflare adapters.
- Session retrieval through `/api/me`.
- Wallet nonce and signature verification through `/api/auth/nonce` and `/api/auth/verify`.
- Pet creation through `/api/pets` with `name` and `species`.
- Current species identifiers: `blob`, `cat`, `frog`, `ghost`.
- Pet detail retrieval through `/api/pets/:id`.
- Token search through `/api/tokens/search`.
- Token update through `/api/pets/:id/tokens`, with a maximum of three selected tokens.
- Current frontend pet moods: `happy`, `calm`, `sad`, `sick`.
- Current frontend includes a `dead` status and `deathReason` display.
- Current pet sprite is emoji-based placeholder art.
- Current global styling is a minimal off-white page with generic white cards and purple primary buttons.

Not present / not confirmed by the inspected frontend archive:

- A `design/` directory or existing design system.
- Actual pixel-art sprite or habitat asset files.
- A satiety field or satiety behavior in the frontend contract.
- An age field in the frontend contract.
- Implemented scene selection, pet collection, leaderboard, or share cards. (The battle arena has since been implemented reusing this design system — habitats, sprites, LCD meters — in `src/pages/DuelLobby.jsx` / `DuelBattle.jsx`.)
- A confirmed backend market refresh interval from frontend source alone.

The design intentionally distinguishes these confirmed capabilities from visual concepts and future product ideas. Update this document when the backend contract or shipped feature set changes.
