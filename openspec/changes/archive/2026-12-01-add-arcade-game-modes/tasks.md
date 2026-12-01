# Tasks

## 1. Data Model And Migration

- [x] 1.1 Add `GameKind` (`MILLIONAIRE`, `SPEED_ROUND`, `SURVIVAL`, `MEMORY_MATCH`), nullable `Attempt.gameKind`, nullable `Attempt.state`, and the lesson/mode/game-kind index to `prisma/schema.prisma`; verify with `npx prisma validate` and `npx prisma generate`.
- [x] 1.2 Create the Prisma migration that adds the enum, columns, backfill, and index, with `UPDATE "Attempt" SET "gameKind" = 'MILLIONAIRE' WHERE "mode" = 'GAME'`; verify against a fresh PostgreSQL database that existing `GAME` attempts become `MILLIONAIRE` and questionnaire attempts remain null.
- [x] 1.3 Add shared game-kind and per-kind `state` Zod schemas plus public-projection types under `src/server/student/games/state.ts`; verify unit tests accept valid Speed/Survival/Memory state and reject malformed state, answer keys, and Memory `cardId` leakage.

## 2. Server Game Engine

- [x] 2.1 Extract the existing Millionaire rules into `src/server/student/games/millionaire.ts` behind the `src/server/student/game.ts` facade; verify the existing `tests/student.integration.test.ts` Millionaire cases pass unchanged.
- [x] 2.2 Implement Speed Round start, per-question deadline, base-plus-bonus scoring, wrong-answer advance, timeout ending, and review; verify unit tests cover fast vs slow scoring, late answers, duplicate answers, deadline expiry, and no answer keys in active payloads.
- [x] 2.3 Implement Survival start with shuffled questions, three lives, score/streak/best-streak tracking, wrong-answer life loss, zero-life ending, bank exhaustion, and review; verify unit tests cover each transition and shuffle persistence across resume.
- [x] 2.4 Implement Memory Match start with four-to-eight card pairs, opaque tile IDs, server-held pair mapping, flip validation, move counting, `turnId` idempotency, completion, resume, locale resolution, and deleted-card handling; verify unit tests cover match/mismatch, invalid turns, replay, and no `cardId` in public state.
- [x] 2.5 Extend `game/start` with optional `kind`, dispatch `game/answer` and state reads from the stored kind, restrict `game/lifeline` to Millionaire, and add `game/flip` plus `game/state` routes; verify integration tests cover kind routing, ownership, independent sessions, TTL expiry, and no cross-kind action leakage.
- [x] 2.6 Add the new server error codes (`no_cards`, `invalid_action`, `invalid_turn`, `already_answered` reuse) and extend `game-failure` mapping; verify unit tests map each code to the correct student-facing failure and preserve state on failure.

## 3. Student Game Catalog And Modes

- [x] 3.1 Add `GameArcade` with the mode selector, URL `mode` handling, availability rules, and default selection, and replace the direct `MillionaireGame` render in `lesson-tabs.tsx`; verify component tests cover default Millionaire, cards-only Memory, mode switching, unavailable mode fallback, and the cards-only Game tab.
- [x] 3.2 Build `SpeedRoundGame` using the shared assessment stage and a numeric countdown that calls the state endpoint at expiry; verify component tests cover start, correct/wrong feedback, timeout, resumed state, and reduced motion.
- [x] 3.3 Build `SurvivalGame` with lives, score, current/best streak, wrong-answer feedback, end state, and replay; verify component tests cover each transition and that lifeline controls never render.
- [x] 3.4 Build `MemoryMatchGame` with a keyboard-operable tile grid, localized faces, match/mismatch feedback, move count, completion, resume, and reduced-motion flips; verify component tests cover the interactions and that matched tiles cannot be selected again.
- [x] 3.5 Add Greek and English student messages for the catalog, all three modes, HUD labels, outcomes, and failure states; verify both locale files have matching keys and the component tests run in English without missing-key output.
- [x] 3.6 Add `docs/games.md` describing mode rules, scoring, state, session expiry, and practice-vs-scored behavior, and update the README feature list; verify the documented constants and behaviors match the specifications and implementation.

## 4. Results And Reporting

- [x] 4.1 Extend `src/server/services/results.ts` with `gameKind`, a per-kind game breakdown, and a practice count, and exclude Memory Match from graded averages, pass rate, score distribution, per-student averages, and class summaries; verify unit/integration tests cover mixed questionnaire, Millionaire, Speed, Survival, and Memory Match data.
- [x] 4.2 Update the lesson and class results views to show game-kind labels, the game-kind breakdown, and a clearly separated Memory Match practice count; verify the results integration tests and an existing results e2e flow still render the dashboard.
- [x] 4.3 Extend lesson and class CSV exports with `game_kind` and `practice` columns and keep existing columns stable; verify tests assert headers, game-kind values, practice markers, and escaped student/school fields.
- [x] 4.4 Add Greek and English results labels for the new game kinds and practice section; verify both locale files have matching keys and the results page tests use the localized labels.

## 5. Integration Verification

- [x] 5.1 Add an `e2e/arcade-games.spec.ts` flow that switches among all four modes, answers a Speed question, loses a Survival life, and completes a small Memory Match; verify the targeted Playwright spec passes.
- [x] 5.2 Run the existing `e2e/student.spec.ts` Millionaire flow and confirm `tab-game` still shows `game-start` by default with no regression.
- [x] 5.3 Run `npm test`, `npm run test:integration`, `npm run lint`, `npm run typecheck`, and `npm run build`; fix regressions and record the commands that passed.

## Workflow follow-up

- Archive the change after review and verification are complete.
- Verify the archived specs and change status after archive.
