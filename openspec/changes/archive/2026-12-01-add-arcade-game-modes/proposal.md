# Proposal

## Why

Students currently have one game format: a Millionaire-style ladder that ends on the first wrong answer. That makes review feel high-stakes and gives teachers no quick, low-pressure way to reuse the bilingual game questions and study cards already generated for every lesson. The content and server-authoritative answer engine are reusable, so adding timed, lives-based, and card-matching modes increases engagement without another AI generation pipeline.

The current `Attempt` record also hard-codes Millionaire concepts (`lifelines`, `reachedLevel`, `gameStatus`), so adding modes safely requires a small generic game-session seam. Without it, each new mode would fork the service and blur the teacher results dashboard.

## What Changes

- Turn the student Game tab into a mode catalog offering Millionaire, Speed Round, Survival, and Memory Match. Default to Millionaire when game questions exist and to Memory Match when only study cards are available.
- Add **Speed Round**: a timed run through the existing game questions. Each question has a server-owned deadline; correct answers earn a base score plus a speed bonus; a timeout ends the round. The student can resume an active run.
- Add **Survival**: a three-life run through shuffled game questions. Correct answers increase score and streak; a wrong answer costs a life and advances; the run ends at zero lives or when the question bank is exhausted. The student can resume an active run.
- Add **Memory Match**: a card-pair practice game built from the lesson's existing study cards. The server holds the shuffled tile layout, validates each pair, and tracks moves and completion. Use up to eight pairs and support Greek/English tile text.
- Add `GameKind` (`MILLIONAIRE`, `SPEED_ROUND`, `SURVIVAL`, `MEMORY_MATCH`) and a per-kind `state` JSON field to `Attempt`; backfill existing game attempts as Millionaire. Keep `AttemptAnswer` for question-based modes; Memory Match stores its board state without answer rows.
- Dispatch start, answer, and state requests by game kind. Keep the existing Millionaire start/answer/lifeline behavior and endpoints working; lifelines remain Millionaire-only.
- Preserve server-authoritative correctness, scoring, timing, and session ownership for every mode. Never send answer keys or explanations in an active question payload.
- Extend the teacher results view and CSV export to distinguish game kinds. Treat Memory Match as a practice activity: show its completion engagement, but exclude it from graded score averages, pass rates, and score distribution.
- Reuse the existing assessment stage, bilingual messages, sound/ambience, mobile layout, keyboard controls, and reduced-motion behavior across the new modes.
- Keep content generation, question editing, card editing, questionnaire scoring, and lesson publication unchanged.

## Capabilities

### New Capabilities

- `game-catalog`: the student-facing game mode catalog, mode availability/default selection, direct mode links, shared game-session lifecycle, resume/expiry, server-authoritative action routing, and the distinction between scored games and practice games.
- `speed-round`: the timed game rules, per-question deadline, speed-bonus scoring, timeout handling, resume behavior, and end-of-round review.
- `survival-game`: the three-life game rules, shuffled question order, streak tracking, wrong-answer progression, end conditions, resume behavior, and end-of-run review.
- `memory-match`: the card-pair practice game, pair selection, bilingual tile text, server-validated matches, move/completion tracking, resume, and replay behavior.

### Modified Capabilities

- `student-experience`: the Game tab is available when either game questions or enough study cards exist, opens the mode catalog, and supports direct links to a specific game mode.
- `quiz-game`: Millionaire becomes one selectable mode in the catalog; its availability and failure behavior are scoped to the Millionaire mode instead of the whole Game tab.
- `assessment-results`: game attempts gain a game-kind dimension, the teacher dashboard and CSV expose it, and Memory Match practice attempts are excluded from graded aggregates.
- `assessment-presentation`: the shared assessment stage explicitly covers every game mode, Millionaire-specific ladder/lifeline hierarchy is scoped to Millionaire, and each new mode gets a legible HUD and result presentation.

## Impact

- Database: add a `GameKind` enum, `Attempt.gameKind`, and `Attempt.state`, plus a migration that backfills existing `GAME` attempts to `MILLIONAIRE`; add an index for lesson/mode/game-kind lookups.
- Server: generalize `src/server/student/game.ts` into per-kind session/state handlers; add memory match pairing logic; extend start/answer routes with an optional game kind and add a flip route for Memory Match.
- Client: add a game mode selector/hub and Speed Round, Survival, and Memory Match components; reuse `AssessmentStage`, `AssessmentAnswer`, sound, celebration, and localization primitives.
- Results: extend attempt rows, mode/game breakdowns, dashboard labels, and CSV columns; keep questionnaire statistics unchanged.
- Tests and docs: unit tests for scoring/state transitions, component tests for the three modes, integration tests for kind routing/resume/results, e2e coverage for mode selection, and README/i18n updates.
- No new runtime dependencies and no content-generation prompt or schema changes.
