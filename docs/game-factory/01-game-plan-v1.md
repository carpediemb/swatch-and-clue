# Swatch & Clue — Game Plan v1

## Game Overview
- **Slug:** `swatch-and-clue`
- **Genre / Category:** `Party`
- **Elevator Pitch:** Swatch & Clue is a warm, tactile studio tabletop color-clue party game inspired by *Hues and Cues*. Each round, the Cue Giver secretly picks one swatch from a perceptually balanced OKLCH studio color board and steers everyone toward it with a crisp one-word cue followed by an optional two-word refinement, culminating in a dramatic animated 3×3 scoring-frame reveal. Designed from the ground up to feel effortless on both living-room screens and phones, it eliminates tiny-tile frustration with a touch magnifying loupe and plays smoothly from Solo vs. AI all the way to 12-player Host + QR Join game nights.
- **Target Audience & Session Length:** Families, friends, and mixed casual/hobbyist game nights (ages 8+). Supports **Classic Match** (10–15 min; 1–2 turns as Cue Giver per player, capped at 6–8 rounds) and **Quick Sprint** (5 min; 4 rounds).

## Player Modes & Multiplayer
- **Supported Modes:**
  1. **Host + QR Join Multiplayer (2–12 players):** Real-time WebSocket rooms powered by Cloudflare Workers + Durable Objects. One host screen (laptop/TV/tablet) shows the big studio spectrum board, room code, scannable QR code, and animated reveals, while players join on phones with zero sign-up—or every player can see the full board on their own device.
  2. **Pass-and-Play (2–6 players on one device):** Built-in privacy curtain ("Pass device to [Player] — Tap to Peek Secret Swatch") so families can play around a single tablet or laptop with zero extra phones required.
  3. **Solo Studio Mode (1 player vs. Smart AI Personas):** Play both sides of the game—guess curated evocative clues given by distinct AI Cue Givers (*Botanist*, *Chef*, *Cinema Buff*, *Painter*) AND take turns giving your own clues while AI bots interpret your words across the perceptual color space and drop realistic guesses!
  4. **Hybrid Bot Fill:** In Host + Join or Pass-and-Play with 2 players, optional 1-click "Add Studio Bot" keeps small groups competitive and lively.
- **Host + Join Flow:** Clicking **Host Game** creates a 4-letter uppercase room code (excluding ambiguous `I/O/0/1`) and displays a large high-contrast room code (`data-testid="room-code"`), a locally rendered SVG QR code (`data-testid="room-qr"`) pointing to `https://swatch-and-clue.carpediem007.workers.dev/?room=XXXX`, a Copy Invite Link button, live player roster, optional Bot buttons, and a Start Game trigger. Scanning or opening `/?room=XXXX` auto-fills the code; players pick a name + tactile studio pin shape and tap **Join Room**. Session reconnection persists via `sessionStorage`.
- **Player Count Buckets (`jengames.com`):** `["1", "2", "3+"]`

## Core Game Loop & Win Conditions
1. **Onboarding & Lobby:**
   - Clean gallery landing screen playable within 10 seconds: prominent buttons for **Solo Play**, **Host Room (Multi-Device)**, **Join Room**, and **Pass & Play**, plus a visual 3-step **How to Play** card right on the screen/modal.
   - Match settings in lobby: **Match Length** (`Quick 5 min` / `Classic 10–15 min`), **Clue Rules** (`Standard` / `Kids & Relaxed`), and optional **Creative Twist Prompts** (`Off` / `On`).
2. **Turn / Round Structure (Two-Clue Funnel):**
   - **Step 1 — Pick Secret Swatch:** The Cue Giver receives a Paint Swatch Card showing 4 distinct candidate hues (well-spaced across the board) and picks 1 secret target (or in Kids/Relaxed mode, can optionally pick any swatch on the board).
   - **Step 2 — Clue 1 (1 Word):** The Cue Giver submits a single evocative word (e.g., *"matcha"*, *"terracotta"*, *"denim"*). Live friendly clue guardrails gently nudge against banned basic color words (`red`, `blue`, `green`, `yellow`, `orange`, `purple`, `pink`, `brown`, `black`, `white`, `gray`, `light`, `dark`, `pale`, `bright`) and warn if a word was already used earlier in the match.
   - **Step 3 — Guess 1 (Pin 1):** All guessers simultaneously select a swatch on the board using hover/touch + magnifying loupe and lock in **Pin #1**. Once all guessers lock in (or timer expires), everyone's Pin #1 reveals on the shared board so the Cue Giver sees where the table landed!
   - **Step 4 — Clue 2 (Up to 2 Words, Optional Skip):** Seeing everyone's first pins, the Cue Giver gives a 1–2 word steering clue (e.g., *"sun-faded jeans"*, *"ripe avocado"*)—or skips straight to scoring if everyone is already dead-on.
   - **Step 5 — Guess 2 (Pin 2):** Guessers place **Pin #2** on a different square to refine their bet.
   - **Step 6 — Animated 3×3 Frame Reveal & Scoring:** A tactile brass/linen **3×3 Scoring Frame** drops smoothly onto the target swatch with staggered audio chimes and floating point badges.
3. **Scoring, Comeback Mechanics & Escalation:**
   - **Guesser Points (scored separately per pin, Pin 1 + Pin 2):**
     - **3 pts** — Exact Bullseye swatch
     - **2 pts** — Inside the 3×3 frame (Chebyshev distance = 1 from target)
     - **1 pt** — Touching the outside of the 3×3 frame (5×5 outer ring, Chebyshev distance = 2)
   - **Cue Giver Points:**
     - Standard (4+ players): **1 pt** per guesser pin inside the 3×3 frame (capped fairly per round so huge 12-player rooms don't explode the scoreboard—e.g. max 6 pts/round or scaled cleanly).
     - Small groups (2–3 players): **2 pts** per guesser pin inside the 3×3 frame (adopting the official 3-player FAQ balancing fix!).
   - **Spotlight Finale (Final Round Comeback Escalation):** The final round is a **"Gallery Spotlight"** round awarding **+1 bonus point** to every bullseye and inside-frame hit, giving trailing players a thrilling shot at a last-second victory without feeling random.
4. **Victory Condition & Rematch Flow:**
   - After all scheduled rounds (every player gets equal turns as Cue Giver), the **Studio Awards & Podium** screen displays final standings, a visual **Palette Gallery** of every round's secret swatch + winning clue, playful titles (*Sharpest Eye*, *Poet Laureate*, *Bullseye Artist*), and a 1-click **Play Again (Same Room)** button that cleanly resets state without re-scanning the QR code.

## Engagement & Fun Upgrades
- **Perceptually Balanced OKLCH Swatch Grid + Touch Magnifying Loupe:** Uses Oklab/OKLCH perceptual color math on a clean **20 columns × 12 rows (240 crisp, clearly distinguishable studio swatches)** grid (instead of 480 muddy, tiny squares) so every adjacent tile is visually distinct and tappable. On touch/hover, a **Floating Magnifying Loupe** pops above the finger/cursor displaying a 3×3 zoomed neighborhood, large swatch preview, coordinate (`D14`), and one-tap Confirm.
- **Simultaneous Phone Guessing + 2-Clue Funnel:** Removes boring clockwise waiting in large groups while preserving the crucial mid-round feedback loop (seeing Pin #1 placements before writing Clue 2).
- **Friendly Live Clue Guardrails (with Kids / Relaxed Mode):** Real-time gentle validation prevents accidental rule-breaking (`red`, `dark`, `light`, 2+ words in Clue 1) without harsh errors, plus a 1-click Relaxed toggle for kids/families.
- **Smart AI Personas & True 1–2 Player Modes:** Curated semantic color-clue knowledge base (~220+ evocative everyday/nature/food/culture swatches mapped to perceptual color coordinates) enables engaging Solo play (both guessing AI clues and giving clues to AI guessers using keyword + perceptual color similarity) and 2-player lobbies with optional AI bots.
- **Anti-Repeat Word Tracker + Optional Creative Prompts + Spotlight Finale:** Tracks previously used clues in the match so groups explore fresher associations, offers optional light round prompts (*Food & Drink*, *Nature*, *Everyday Object*, *Mood/Vibe*, *Free Choice*), and closes with the +1 bonus Spotlight Finale.
- **Tactile Animated 3×3 Studio Frame + Accessibility & Shaped Pins:** Distinct geometric pin badges (circle, diamond, triangle, star, hex, etc. with player initials) ensure pins never blend into the color board or rely on pin color alone, paired with an optional **Color-Assist Compass** toggle showing Hue Family / Warmth / Lightness badges in the loupe.

## Visual Direction, Audio & UX
- **Aesthetic & Palette:** Tactile studio paint-swatch tabletop inspired by artisan Pantone / Risograph swatch books on warm gallery paper (`#F7F3EC` cream paper background, `#EFE9DE` card surface, `#1F2421` ink charcoal typography, `#C84B31` vermilion studio accent for primary actions and `jengames.com` card accent, `#2A6F68` teal secondary, `#D99B26` studio brass for the 3×3 scoring frame). Neutral matte framing ensures the color spectrum board is the undisputed visual hero with zero surrounding chromatic bias.
- **Typography & Motion:** Warm editorial display serif (`Fraunces` or Georgia fallback) paired with clean geometric sans (`Plus Jakarta Sans` / system sans) and tabular monospace (`JetBrains Mono` / monospace) for swatch coordinates (`B07`) and scores. Subtle spring physics for pin drops, frame reveal sweep, and confetti flecks on bullseyes.
- **Web Audio SFX:** Synthesized warm tactile Web Audio effects (soft paper card flip, wooden pin tap, brass frame chime, rising triad arpeggio for 1/2/3 pt reveals, celebratory chord for match win) with a persistent header Mute toggle.
- **Desktop (1440×900) & Mobile (390×844) Layout Priorities:**
  - Desktop: Split gallery layout—large centered swatch board with coordinate margins on the left/center, compact live scoreboard + clue card + action controls on the right rail, zero scroll needed during play.
  - Mobile (`390×844`): Vertical compact HUD (clue pill + round badge at top), full-width pinch-free responsive swatch grid with above-finger **Magnifying Loupe** + sticky bottom **Confirm Swatch [Coord]** bar, zero horizontal overflow (`overflowX === 0`).

## Technical Architecture
- **Frontend Stack:** Vite + TypeScript + vanilla lightweight DOM/Canvas/SVG (or React + Vite + TypeScript) bundled into static assets in `dist/`, with zero external runtime CDN dependencies (fonts gracefully enhanced with clean local stacks, QR code rendered client-side via bundled `qrcode` SVG generator).
- **Backend & Realtime Sync:** Single Cloudflare Worker (`src/worker.ts`) serving static assets via `[assets]` binding AND routing `/api/rooms` + `/api/room/:code/ws` to a Cloudflare Durable Object (`GameRoom`) managing authoritative room state, simultaneous guess hiding/reveal, server-side round timers with graceful auto-advance, bot turns, and WebSocket reconnection/keepalive.
- **Deployment Target:** `https://swatch-and-clue.carpediem007.workers.dev` (Cloudflare account `3ab8ba861c376f301ac4445ff0777f62`), archived at `https://github.com/carpediemb/swatch-and-clue`, and published to `https://jengames.com/factory/` after passing all automated eval gates.

## Research Sources
- [Hues and Cues: Review — Hexagamers](https://hexagamers.com/hues-and-cues-review/) — Highlights why the two-clue funnel and printed 3×3 scoring frame drive accessibility and table laughter.
- [How to Play Hues and Cues (Rules, Scoring and Rounds) — King Panda Games](https://www.kingpandagames.com/hues-and-cues-rules/) — Confirms exact 3/2/1 guesser scoring, 1 pt per cone in frame for Cue Giver, banned color/light/dark cues, and 2-player limitation.
- [A World of Color: Hues & Cues — Settler of the Boards](https://settleroftheboards.com/a-world-of-color-hues-cues/) — Documents the 3-player Cue Giver scoring fix (2 pts per token in frame), kids "pick any color" variant, and colorblind accessibility considerations.
- [Hues and Cues — worth getting? (r/boardgames)](https://www.reddit.com/r/boardgames/comments/1dr4304/hues_and_cues_worth_getting/) — Real player complaints about repeated clues across sessions and how house-rule prompt twists keep replayability fresh.
- [OKLCH from a UI Designer's Perspective — Design Systems Collective](https://www.designsystemscollective.com/oklch-from-a-ui-designers-perspective-moving-beyond-intuition-in-color-design-9874a536257d) — Explains why Oklab/OKLCH provides perceptually uniform lightness, chroma, and hue steps compared to uneven RGB/HSL grids.
- [Color Game — Method of Action](https://color.method.ac/) — Inspiration for clean neutral studio UI framing and experimental color-vision assistance in color-matching web games.
