# Design

## Context

See `proposal.md` for motivation. The existing game is a single service in `src/server/student/game.ts` backed by `Attempt` fields that describe Millionaire only: `gameStatus`, `currentIndex`, `questionOrder`, `lifelines`, and `reachedLevel`. The lesson already generates 10–15 game questions and 8–16 study cards, and `lesson-data.ts` already localizes both. The student Game tab currently renders `MillionaireGame` directly in `lesson-tabs.tsx`.

The design must add three modes without duplicating the scoring/results pipeline, breaking the existing Millionaire API and e2e flow, or letting practice activity distort graded results.

## Goals / Non-Goals

**Goals:**

- One kind-aware game session surface that all four modes use for start, resume, action, and state projection.
- Server-authoritative answers, deadlines, lives, streaks, and memory pair identity.
- A mode catalog that defaults to Millionaire when questions exist and to Memory Match when only cards exist.
- Results and CSV that distinguish game kinds and separate Memory Match practice from graded attempts.
- Reuse of the existing assessment stage, sound, localization, and responsive layout.

**Non-Goals:**

- No new AI generation, question/card schema changes, or lesson publication changes.
- No real-time multiplayer, teams, rooms, or leaderboards.
- No change to questionnaire scoring, drafts, class statistics from questionnaires, or Millionaire lifelines.
- No new runtime dependency.

## Decisions

### Extend `Attempt` instead of adding a parallel game-session table

Add a `GameKind` enum (`MILLIONAIRE`, `SPEED_ROUND`, `SURVIVAL`, `MEMORY_MATCH`), `Attempt.gameKind`, and `Attempt.state Json?`. Keep `AttemptAnswer` as the response log for Millionaire, Speed Round, and Survival. Memory Match stores its board in `state` and writes no answer rows.

Why: `Attempt` already owns student identity, scoring fields, timestamps, result ownership, the dashboard, CSV export, and deletion. A new table would duplicate all of that and force every results query to union two sources. The existing Millionaire columns remain for compatibility; new modes use `state` rather than adding columns per game.

Alternatives considered: a dedicated `GameSession` table (rejected for duplication and migration cost); separate tables per game (rejected for the same reason plus type sprawl).

Existing `GAME` rows are backfilled to `MILLIONAIRE`. The service treats a null `gameKind` on a `GAME` attempt as Millionaire so a partially migrated database still resumes old sessions. Questionnaire rows keep a null `gameKind` and `state`.

### Use a facade plus per-kind handlers

Keep `src/server/student/game.ts` as the public facade used by routes and tests. Move shared loading/ownership/translation helpers into the facade, and add `src/server/student/games/` with:

- `millionaire.ts` — the current logic, moved without behavior changes.
- `speed.ts` — deadline, scoring, timeout, review.
- `survival.ts` — shuffle, lives, streak, end conditions.
- `memory.ts` — pair selection, tile state, flip validation.
- `state.ts` — Zod schemas and public projections for each `state` shape.

`startGame`, `getGameState`, `answerGame`, and `consumeLifeline` dispatch on the stored game kind. `consumeLifeline` rejects every kind except Millionaire. Existing Millionaire call signatures remain valid; `startGame` gains an optional `kind` defaulting to `MILLIONAIRE`.

Why: the current service is already the only place that knows game rules, and tests import it directly. A facade preserves those imports while keeping each mode small and independently testable.

### Keep the existing routes, extend start, add flip and state

- `POST /game/start` accepts an optional `kind`; omitted means Millionaire. The start response remains mode-shaped but always includes `attemptId` and `kind`.
- `POST /game/answer` does not need a kind from the client; it loads the attempt and dispatches on the stored `gameKind`. This prevents a client from evaluating a Survival answer with Millionaire rules.
- `POST /game/lifeline` remains Millionaire-only and returns `invalid_action` for other kinds.
- `POST /game/flip` is new and Memory Match-only.
- `GET /game/state?attemptId=...` is new and returns the public state for any kind. The Speed Round client calls it when its countdown reaches zero so the server can end an expired round; it also supports resume without starting a new session.

Why: adding a `kind` path segment would duplicate route handlers and break existing start/answer consumers. Dispatching answer from stored state is also stricter than trusting a request field.

### Model mode state explicitly and keep projections separate

`state` shapes:

- Speed Round: `{ questionStartedAt: ISO, deadlineAt: ISO }`.
- Survival: `{ lives: 1 | 2 | 3, streak: number, bestStreak: number }`.
- Memory Match: `{ tiles: Array<{ id: string; cardId: string; side: "prompt" | "answer" }>, matchedTileIds: string[], moves: number }`.

`questionOrder` continues to hold the selected question IDs (or card IDs for Memory Match), and `currentIndex` continues to hold the question position. Scoring rules:

- Speed: 15-second per-question window; correct = 100 base + up to 100 proportional speed bonus, rounded; wrong = 0 and advance; timeout ends the round; `maxScore = questionCount * 200`; `percentage = round(score / maxScore * 100)`.
- Survival: three lives; correct = +1 score and +1 streak; wrong = −1 life, streak reset, advance; end at zero lives; complete when the bank is exhausted; `maxScore = questionCount`; `percentage = round(score / maxScore * 100)`.
- Memory: `maxScore = pairCount`; `score = matchedPairs`; completion sets 100%; `passed` mirrors completion for storage compatibility but results treat the kind as practice.

Memory tile IDs are random opaque strings generated at start. They must not embed `cardId`, and the public projection returns only `{ id, text, matched }`. The server resolves text from the card translation using the requested locale and the lesson's source locale as fallback. If a selected card was deleted mid-session, the server ends the Memory Match session rather than serving an inconsistent board.

Why: `state` is read as one validated object per kind; public projections ensure a client cannot learn answer keys or pair identity. Storing text would duplicate and stale localized content.

### Use server receipt time for Speed Round

The deadline is stored when each question is served. An answer is accepted only if it belongs to the current question and the server receives it before `deadlineAt`. No client clock or elapsed value is trusted. The response includes `remainingMs` so the client can render a countdown between server calls. On expiry, the client calls `/game/state`; the server ends the attempt and returns the review state.

Why: client timers are advisory. A student can pause JavaScript or change the clock; only the server can enforce the game contract. A small network-latency grace period is intentionally not added because it would make the published deadline ambiguous; the client disables answers at zero and the server is the final authority.

### Idempotency

- Question modes rely on the existing unique `(attemptId, questionId)` answer constraint; a retried answer returns `already_answered` without double-scoring.
- Memory Match flip requests include a client-generated `turnId`. The server stores the last accepted `turnId` in `state` and returns the current state for an exact repeat without incrementing moves. A different turn with already matched/invalid tiles is rejected.

Why: mobile networks retry requests; without this, a retried flip could inflate the move counter or a retried answer could advance twice.

### UI: a mode switcher around the existing game components

Replace the direct `MillionaireGame` render in `lesson-tabs.tsx` with `GameArcade` when `data.game.length > 0 || data.cards.length >= 4`. `GameArcade`:

- Shows a compact, keyboard-operable mode selector with Millionaire, Speed Round, Survival, and Memory Match; unavailable modes are omitted.
- Selects the `mode` query parameter when valid, otherwise Millionaire when questions exist, otherwise Memory Match.
- Renders the selected component immediately below the selector. Millionaire keeps its existing start screen and test IDs, so the current e2e flow still sees `game-start` after opening the Game tab.
- Writes the selected mode back to the URL with `router.replace`, preserving `tab=game`.

New components `SpeedRoundGame`, `SurvivalGame`, and `MemoryMatchGame` reuse `AssessmentStage`, `AssessmentAnswer`, `useStudentSound`, `BalloonCelebration`, and `useReducedMotion`. A shared `useArcadeSession` hook handles start/action/state calls, the `game-failure` mapping, loading flags, and abort-safe updates so the three components do not copy network logic.

`lesson-tabs.tsx` availability changes to include cards-only lessons. The tab label stays localized as `Game`.

Why: a separate catalog landing page would add a click before every game and break the existing `game-start`-after-tab flow. A selector preserves the current flow while exposing the new modes.

### Results treat Memory Match as practice

Add `gameKind` to `AttemptRow`. Extend `LessonResults.stats` with a per-kind game breakdown and a practice count; keep the existing questionnaire/game combined counts. Graded aggregates (average, median, pass rate, score distribution, per-student best/average) exclude `MEMORY_MATCH`. The attempt list still shows Memory Match with a practice label and its pair/move outcome. Class-level summaries and per-student averages also exclude practice attempts. CSV adds `game_kind` and `practice` columns.

Why: a memory game's move/time result is not comparable to a graded question score. Excluding it keeps existing assessment statistics meaningful while still showing engagement.

### Migration and rollback

Migration order:

1. Create `GameKind`.
2. Add `Attempt.gameKind` and `Attempt.state`.
3. Backfill `UPDATE "Attempt" SET "gameKind" = 'MILLIONAIRE' WHERE "mode" = 'GAME'`.
4. Add `@@index([lessonId, mode, gameKind])`.
5. Deploy the app.

Rollback drops the index, columns, and enum. Old attempts remain; new game attempts and their state are lost on rollback, which is acceptable for a pre-release feature. The app must be deployed after the migration so the Prisma client knows the new columns.

## Risks / Trade-offs

- **`state` JSON can drift from the Prisma shape** → Validate every read/write with a per-kind Zod schema; reject an invalid state with a clear server error rather than guessing.
- **Memory Match state can grow with many pairs** → Cap at eight pairs (sixteen tiles), which is small enough for JSONB and the UI.
- **Timer expiry while the tab is hidden** → The server deadline continues; the client checks state on return and shows the ended result. This is intentional and consistent with a timed game.
- **Card edits during a Memory Match session** → Selected card IDs may disappear. End the session with an ended/practice result instead of rendering partial pairs.
- **New game kinds inflate the results page** → Default the game-kind breakdown to compact labels plus counts, and keep Memory Match out of graded bands.
- **Existing Millionaire tests and e2e selectors** → Preserve the `/game/start` default kind, the `game-start` screen, and existing test IDs; add new test IDs for the mode selector and new modes.
- **Client retries inflate Memory Match moves** → Require `turnId` and persist the last accepted turn in state.
- **Question order for Survival is random** → Tests assert set/order persistence rather than a specific hard-coded order; the shuffle helper accepts an injected RNG.

## Open Questions

- Whether the 15-second Speed Round window and 100/100 scoring constants should become environment configuration. The spec fixes the behavior for this change; making them configurable later would not change the mode contract.
- Whether teachers should eventually see per-game-kind engagement charts beyond counts. The first iteration exposes counts and practice separation; richer charts are a follow-up.
