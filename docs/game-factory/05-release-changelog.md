# Swatch & Clue — Release Changelog

## Live Links & Archive
- **Play Live:** https://swatch-and-clue.carpediem007.workers.dev
- **Jen Games Factory Directory:** https://jengames.com/factory/ (listed with custom 16:9 studio box cover art at `/assets/cover-swatch-and-clue.webp`)
- **GitHub Repository:** https://github.com/carpediemb/swatch-and-clue

## Top Mechanics & UX Adopted (Gemini + Codex Research)
1. **Perceptually Balanced 20×12 OKLCH Swatch Board:** 240 in-gamut sRGB swatches mapped via Oklab/OKLCH so every adjacent shade is crisp and distinct across warm studio paper framing.
2. **Coarse-Tap + Persistent 3×3 Precision Loupe (Codex Upgrade):** Tapping any tile opens a zoomed 3×3 picker (`112×46px` tap cells on mobile) with directional nudges, optional **Color-Assist** descriptors, and an explicit `Lock Pin · Coord` button—eliminating fat-finger mistakes on phones.
3. **In-Grid Neighborhood Preview & Normalized Cue Giver Scoring:** Cue Givers see their secret swatch directly inside the full board so neighboring colors never mislead them, and Cue Giver points normalize cleanly to `0–4 pts` across 2–12 players (`round(4 × in-frame pins / (2 × eligible guessers))`).
4. **Always-Open Pin 2 + Story-First Staged Reveal:** Removing the giver veto keeps Pin 2 engaging even when Clue 2 is skipped; overlapping players render as numbered geometric pin stacks while a single player's Pin 2 must differ from their Pin 1 (preserving the 5-point round cap). Reveals animate the golden brass 3×3 frame, highlight the biggest Pin 2 pivot, and archive each round in the end-of-match **Palette Gallery**.
5. **Hybrid Play Modes:** Instant 5-round **Solo Challenge** (28 hand-authored studio clue pairs), **Host + QR Join** real-time Cloudflare Durable Objects multiplayer (2–12 players, Duo Gallery Co-op at 2 players, optional Studio Bots, optional Fresh Clues themes, same-room rematch), and **Pass & Play** (2–4 players with privacy handoff curtains).

## Issues Discovered & Fixed During QA
- **Pin 2 Rule Clarity (`P2-01` from Round 1):** Clarified cross-player overlap vs. same-player Pin 2 uniqueness in `03-final-build-spec.md` and added explicit inline guidance inside `PrecisionPicker`.
- **Mobile Above-the-Fold Ergonomics (`390×844`):** Streamlined the mobile header to a single `41px` row and integrated guessing prompts into `PrecisionPicker` so the entire board, 3×3 loupe, and `Lock Pin` button fit cleanly above the fold (`715.7px` total height, `0px` horizontal overflow).
- **Phone Guest Lobby Hierarchy:** Reordered non-host multiplayer lobbies so joined players immediately see live sync status and the player roster at the top, with invite QR tucked into a collapsible panel below.

## Final Eval Gate Results
- **Eval Gate 1A (Plan):** PASS (`12,316` chars, `10` citations)
- **Eval Gate 1B (Codex Review — `gpt-6.2-sol`):** PASS (`20,180` chars, `125` sources consulted)
- **Eval Gate 2 (Technical Smoke — Desktop, Mobile, Multiplayer):** PASS (`HTTP 200`, `0` console/page/network errors, `0px` overflow, Room Code + local SVG QR verified)
- **Stage 4 QA (Codex Round 2 + Full Playwright E2E Suite):** `0` P0, `0` P1, `0` P2 bugs confirmed (`ux_score: 8/10`, `fun_clarity_score: 7/10`, `0` runtime/network errors); full 5-round Solo playthrough, Palette Gallery + Play Again, clue guardrails, and full 2-tab Multiplayer round sync independently verified via Playwright E2E.
- **Eval Gate 4 (`jengames.com/factory/` Integrity):** PASS (`factory_games` updated cleanly, 3 total factory games intact, live game URL HTTP 200, custom WebP cover HTTP 200).
