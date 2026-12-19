# Swatch & Clue — Final Build Specification

## Feedback Decision Matrix (Gemini + Codex Synthesis)

| Proposal / Source | Decision | Rationale |
| :--- | :--- | :--- |
| **Coarse-tap overview + persistent 3×3 Precision Picker (44×44px cells) + explicit Lock button** (Codex) | **Accepted** | On a 390px phone, 20 columns are ~18px wide; separating coarse board tap from a large 3×3 precision picker + explicit `Lock Pin` action eliminates accidental locks and hover-only traps. |
| **In-grid neighborhood preview for the Cue Giver** (Codex) | **Accepted** | Swatches shift visually depending on neighboring colors; highlighting the Cue Giver's secret swatch directly inside the full grid prevents "card vs. board" disappointment. |
| **Always allow Pin 2; remove giver veto; allow different players to share squares (numbered stacks) while requiring a player's own Pin 2 to differ from their own Pin 1** (Codex) | **Accepted** | Ensures guessers never lose their second pin to a timeout or skip, never fight over other players' squares (overlapping players render as numbered stack badges), and caps each player's round maximum cleanly at 5 points (3 exact + 2 adjacent). |
| **Normalized Cue Giver scoring (`round(4 × in-frame pins / (2 × eligible guessers))`)** (Codex) | **Accepted** | Produces fair 0–4 giver points across any group size (2–12 players) while keeping classic 3/2/1 guesser math and displaying the exact fraction (`3/4 in frame`) on the score card. |
| **Story-first staged reveal + Gallery Spotlight treatment (drop last-round point multiplier)** (Codex) | **Accepted** | Revealing Pin 1 → Pin 2 → 3×3 Frame + "Biggest Move" lets the table laugh at disagreements first; removing the final-round multiplier avoids unfair leader-boosts and keeps every Cue Giver turn balanced. |
| **Honest Solo Curated Challenge (24 hand-authored clue pairs) + Duo Gallery Co-op + Optional Lobby Bots** (Modified Gemini + Codex) | **Modified** | Ships a zero-friction, genuinely clever 24-card curated Solo Challenge (5 rounds out of 25) AND 2-player Duo Gallery Co-op, while keeping lightweight perceptual-color Studio Bots available as an optional toggle in Host+Join lobbies for flexible testing & small-group competitive play. |
| **Unified pacing timers (25s/25s/15s/18s) with auto-advance on all-locked + Relaxed (Untimed) mode** (Codex) | **Accepted** | Prevents idle givers/guessers from stalling online rooms while allowing cozy untimed play for families and Pass-and-Play. |
| **Soft inline word guardrails (hard-stop only empty/overlength/coordinate leaks; soft warnings for basic colors & repeats)** (Codex) | **Accepted** | Keeps clue entry friendly and frustration-free (hyphenated words count as 1 word), with a 1-click Kids/Relaxed toggle that removes color-word & word-count checks. |
| **Fresh Clues optional private creative prompt deck** (Codex) | **Accepted** | Privately offers 2 optional category prompts (e.g., *Kitchen*, *Outdoors*, *Wardrobe*, *Childhood*) + *Free Choice* on select rounds to prevent repeated clues across sessions, revealed after scoring. |
| **Shared pure rules reducer + Durable Object `ctx.storage` persistence + role-filtered snapshots** (Codex) | **Accepted** | Guarantees zero leaked targets, zero double-scoring on reconnect/alarm retries, and seamless seat recovery across hibernation or phone screen-locks. |
| **Precomputed versioned in-gamut sRGB palette from OKLCH + optional Color-Assist descriptor** (Gemini + Codex) | **Accepted** | Guarantees identical sRGB hex rendering across board, swatch card, picker, and reveal while keeping neighbor contrast crisp and accessible. |
| **Voice chat / Open-text NLP bot clue interpreter** (Deferred) | **Deferred** | Unnecessary scope for v1; remote players use existing voice/video calls, and curated Solo clues deliver far higher humor and accuracy than crude keyword-matching bots. |

## Locked Scope & Mechanics

### 1. Studio Swatch Board (`20 cols × 12 rows = 240 swatches`)
- Coordinates: Rows `A`–`L` (12 lightness/chroma bands, pale sunlit tints at `A` to deep velvety shades at `L`), Columns `01`–`20` (20 perceptually uniform OKLCH hue steps around the color wheel, versioned in `src/shared/palette.ts`).
- Every cell stores `{ id, row, col, coord: "D14", hex, hueName, toneName }` so all views (board, card, precision 3×3 picker, reveal, Palette Gallery) render identical in-gamut sRGB hex colors.
- Optional **Color-Assist** toggle in the top header displays `{hueName} · {toneName}` (e.g., `Teal · Soft Pastel`) inside the precision picker and target card.

### 2. Supported Modes
- **Solo Challenge (1 Player):** 5 rounds drawn without replacement from 24 hand-crafted, witty, evocative studio clue pairs (each mapped to a real board coordinate). Player gets Clue 1 → Locks Pin 1 → Sees Clue 2 → Locks Pin 2 → Dramatic 3×3 Frame Reveal → Final Gallery & Grade out of 25 pts (plus 1-click Play Again with fresh clues).
- **Host + Join Multiplayer (2–12 Players):**
  - Cloudflare Worker + Durable Object (`GameRoom`) keyed by 4-character room code (alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
  - Host Lobby shows bold Room Code (`data-testid="room-code"`), locally generated SVG QR code (`data-testid="room-qr"`) encoding `${origin}/?room=${code}`, Copy Invite Link button, Match Settings (`Classic` / `Quick`, `Standard` / `Relaxed`, `Timed` / `Untimed`, `Fresh Clues`), live player roster with auto-assigned distinct geometric pin icons (circle, diamond, triangle, star, square, hex, shield, heart, club, pentagon, ring, cross), **Add Studio Bot** button, and **Start Game** button (enabled with 2+ players, including 2-human **Duo Gallery** mode or 2+ with bots).
  - Opening `/?room=XXXX` goes straight to the Join card with code prefilled (`data-testid="join-code-input"`), nickname input (`data-testid="player-name-input"`), and **Join Room** button (`data-testid="join-submit-btn"`).
  - Reconnect token persisted in `sessionStorage` so refreshing/waking a phone seamlessly restores the player's seat and current phase.
- **Pass & Play (2–4 Players on One Device):**
  - Quick player name setup (default 2–4 seats, editable names), automatic untimed pacing, and explicit privacy handoff curtains (`Hand device to [Name] → Tap to Reveal`) before peeking at the secret swatch or placing private pins.

### 3. Round Loop & Scoring Rules
1. **Pick Target & Clue 1 (`PICK_CLUE_1`):** Cue Giver receives 4 well-spaced candidate swatches (1 from each quadrant/lightness band). Clicking a candidate highlights it right on the full swatch board so they see its real neighborhood. Cue Giver submits a 1-word Clue 1 (hyphenated compounds = 1 word). In *Fresh Clues* mode, every 2nd/3rd round privately offers 2 optional theme prompts or *Free Choice*.
2. **Guess 1 (`GUESS_1`):** Guessers tap any tile on the overview board to open/recenter the **3×3 Precision Picker** (large 44×44px zoomed swatches + directional nudge buttons + keyboard arrows), then click **`Lock Pin 1 · <COORD>`**. All guesses stay hidden until every eligible guesser locks in (or timer expires).
3. **Reveal Pin 1 & Clue 2 (`CLUE_2`):** All Pin 1 markers appear on the board so the Cue Giver sees how the group interpreted Clue 1! Cue Giver submits up to a 2-word refinement Clue 2 OR clicks **No Extra Clue**.
4. **Guess 2 (`GUESS_2`):** Guessers select and lock **Pin 2** on any square different from their own Pin 1 (other players' squares are never blocked).
5. **Staged Story Reveal (`REVEAL`):**
   - Displays both clues side by side (and any secret Fresh Clue prompt if used).
   - Shows Pin 1 rings → Pin 2 markers → animates the golden brass **3×3 Scoring Frame** onto the secret swatch (clipped cleanly at board edges with no wraparound) and highlights the **Biggest Move** if any player improved from Pin 1 to Pin 2.
   - **Guesser Score:** Per pin: Exact (`d = 0`) = **3 pts**, Inside 3×3 (`d = 1`) = **2 pts**, Touching outer 5×5 ring (`d = 2`) = **1 pt**, Else **0 pts** (`d = max(|dr|, |dc|)`). Max 5 pts per round.
   - **Cue Giver Score:** Competitive (3+ players): `Math.round((4 * inFramePins) / (2 * eligibleGuessers))` (where `d <= 1` counts in-frame, yielding `0–4 pts`), displaying the exact fraction (`3/4 in frame`). In 2-player **Duo Gallery** co-op: shared team score tracks the guesser's pins each round toward a 20-point gallery goal!
   - Saves `{ roundNumber, giverName, targetCoord, targetHex, clue1, clue2, promptTag, bestMove }` to the match's **Palette Gallery**.
6. **Match End & Rematch (`GAME_OVER`):**
   - Studio Podium / Duo Score Banner, playful awards (*Eagle Eye*, *Best Pivot*, *Color Poet*), interactive **Match Palette Gallery** showing every round's color swatch and winning clues, and 1-click **Play Again (Same Room)** resetting state while preserving the room & roster.

## UI Screens & Interactive Test Hooks

1. **Home / Title Screen:**
   - `data-testid="play-solo-btn"` — Starts Solo Challenge immediately (first clue playable in <2s).
   - `data-testid="host-game-btn"` — Creates a new multiplayer room via `POST /api/rooms` and opens the Host Lobby.
   - `data-testid="open-join-btn"` — Opens the Join Room card.
   - `data-testid="pass-play-btn"` — Opens Pass-and-Play setup.
   - `data-testid="how-to-play-btn"` — Opens concise visual How to Play modal.
2. **Host Lobby Screen:**
   - `data-testid="room-code"` — Bold 4-letter room code.
   - `data-testid="room-qr"` — Locally rendered `<svg>` QR code with `aria-label="Room QR Code"`.
   - `data-testid="copy-invite-btn"` — Copies canonical join URL.
   - `data-testid="add-bot-btn"` — Adds a Studio Bot to the lobby.
   - `data-testid="start-game-btn"` — Starts the match (enabled once 2+ players are in lobby).
3. **Join Room Screen:**
   - `data-testid="join-code-input"` — 4-letter room code input (auto-filled from `?room=XXXX`).
   - `data-testid="player-name-input"` — Player nickname input.
   - `data-testid="join-submit-btn"` — Joins the room via WebSocket.
4. **Active Gameplay Screen (Solo, Pass & Play, Multiplayer):**
   - `data-testid="swatch-board"` — Responsive 20×12 OKLCH studio swatch board.
   - `data-testid="precision-picker"` — Persistent 3×3 zoomed precision swatch selector (44×44px cells + nudge controls).
   - `data-testid="lock-pin-btn"` — Explicit confirmation button (`Lock Pin 1 · D14` / `Lock Pin 2 · E15`).
   - `data-testid="clue-input"` & `data-testid="submit-clue-btn"` & `data-testid="skip-clue2-btn"` — Cue Giver inputs.
   - `data-testid="next-round-btn"` — Advances from Reveal to next round or Match Summary.
   - `data-testid="mute-toggle-btn"` & `data-testid="assist-toggle-btn"` — Persistent audio mute & Color-Assist toggles.
5. **End / Rematch Screen:**
   - `data-testid="palette-gallery"` — Visual swatch archive of the match.
   - `data-testid="play-again-btn"` — 1-click rematch (preserves room in multiplayer).

## Verification Checklist
1. **Desktop (1440×900) & Mobile (390×844) Layout:** Zero horizontal overflow (`overflowX === 0`), zero console/page/network errors, full board + precision picker usable without clipping.
2. **Solo Instant Playthrough:** Click **Solo Challenge** → tap swatch → refine inside 3×3 Precision Picker → **Lock Pin 1** → read Clue 2 → select different tile → **Lock Pin 2** → verify animated 3×3 scoring frame, score award, and **Next Round** progression through Match Summary + **Play Again**.
3. **Multiplayer Host + QR Join (2 Contexts):** Host creates room → verify `room-code` and local SVG `room-qr` → Phone opens `/?room=XXXX` → enters `CodexQA` → taps Join → verify host roster updates live → Start Game → verify role-filtered turns and WebSocket sync with zero errors.
4. **Clue Guardrails & Edge Cases:** Verify empty/coordinate clues (`D14`) are blocked, basic color warnings appear softly in Standard mode, Pin 2 cannot be placed on own Pin 1, and edge-tile 3×3 frames clip cleanly inside the grid.
