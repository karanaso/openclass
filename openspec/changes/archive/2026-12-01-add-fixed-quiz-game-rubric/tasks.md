# Tasks

## 1. Fixed rubric definition and student copy

- [x] 1.1 Add `src/lib/self-assessment.ts` with the two section IDs, ten ordered item IDs, 1–5 rating bounds, a Zod submission schema that requires every item, and a safe parser for stored ratings; verify `npx tsc --noEmit`
- [x] 1.2 Add student-facing English and Greek message keys for section headings, all ten statements, the five scale labels, Rubric tab guidance, form submit/skip, confirmation, errors, and accessibility text; verify `npx vitest run tests/messages.test.ts`
- [x] 1.3 Add `tests/self-assessment.test.ts` covering ten items, fixed order, valid ratings, missing and extra items, out-of-range values, and malformed stored data; verify `npx vitest run tests/self-assessment.test.ts`

## 2. Data model and migration

- [x] 2.1 Add the `SelfAssessment` model with `attemptId @unique`, `lessonId`, `locale`, `ratings`, `createdAt`, cascading relations, and indexes; remove `Lesson.rubric` and `Lesson.rubricEdited`; add inverse relations to `Attempt` and `Lesson`; verify `npx prisma validate`
- [x] 2.2 Create the migration that adds `SelfAssessment` and drops both rubric columns; verify the generated SQL contains the new table, unique constraint, foreign keys, index, and both `DROP COLUMN` statements
- [x] 2.3 Update lesson fixtures, seeds, and test helpers that still pass `rubric` or `rubricEdited`; verify `npx tsc --noEmit` and `npx vitest run --config vitest.integration.config.ts tests/repositories.integration.test.ts`

## 3. Self-assessment service and student API

- [x] 3.1 Implement `src/server/services/self-assessment.ts` with read and submit operations that validate all ten ratings, require a completed questionnaire or game attempt, scope access to the owning student and lesson, and return an existing response without overwriting it; verify with the integration tests added in 3.3
- [x] 3.2 Add `GET` and `POST /api/s/[token]/lessons/[lessonId]/self-assessment` using the existing student guard and share-link checks; verify the routes return the stored response, 422 for invalid ratings, and not-found behavior for foreign or cross-lesson attempts
- [x] 3.3 Add `tests/self-assessment.integration.test.ts` covering a complete submission, read-back, incomplete and invalid ratings, duplicate submission returning the original, unfinished attempt rejection, wrong student and wrong lesson rejection, read scoping, and cascade deletion when an attempt is deleted; verify `npx vitest run --config vitest.integration.config.ts tests/self-assessment.integration.test.ts`

## 4. Fixed Rubric tab

- [x] 4.1 Add `src/components/student/fixed-rubric.tsx` as a read-only two-section display of the ten statements with the 1–5 scale explanation and no editing controls; verify it compiles with `npx tsc --noEmit`
- [x] 4.2 Add `tests/fixed-rubric.test.tsx` asserting both sections, all ten statements, the scale labels, the self-check-only message, and the absence of edit or generation controls; verify `npx vitest run tests/fixed-rubric.test.tsx`
- [x] 4.3 Replace `LessonRubric` with `FixedRubric` in `lesson-tabs.tsx`, remove `rubric` from `StudentLessonData` and `loadLessonForStudent`, and set Rubric tab availability to quiz or game content; verify `npx vitest run tests/lesson-tabs.test.tsx` and `npx vitest run --config vitest.integration.config.ts tests/student.integration.test.ts`
- [x] 4.4 Remove `src/components/student/lesson-rubric.tsx` and `tests/lesson-rubric.test.tsx`; verify no stale `LessonRubric` or `parseLessonRubric` imports remain with `rg` and `npx tsc --noEmit`
- [x] 4.5 Extend `tests/lesson-tabs.test.tsx` for a quiz-only lesson, a game-only lesson, a lesson with no assessable activity, the direct Rubric tab link, and the fixed content appearing without stored rubric data; verify `npx vitest run tests/lesson-tabs.test.tsx`

## 5. Self-assessment form on result screens

- [x] 5.1 Add `src/components/student/self-assessment-form.tsx` with existing-response lookup, ten rows of five star controls, submit and skip actions, incomplete and failure states, a read-only confirmation state, keyboard focus, screen-reader labels, and locale-independent rating preservation; verify it compiles with `npx tsc --noEmit`
- [x] 5.2 Add `tests/self-assessment-form.test.tsx` covering the ten statements, five controls per statement, disabled submit until complete, existing-response read-only mode, successful submission, skip behavior, lookup and submission failures that leave the result usable, and locale switching that preserves ratings; verify `npx vitest run tests/self-assessment-form.test.tsx`
- [x] 5.3 Render the form after the questionnaire summary in `questionnaire.tsx` using `result.attemptId`; verify `npx vitest run tests/questionnaire.test.tsx`
- [x] 5.4 Render the form in the result states of `millionaire-game.tsx`, `speed-round.tsx`, `survival-game.tsx`, and `memory-match.tsx` using each result's `attemptId`; verify `npx vitest run tests/millionaire-game.test.tsx tests/arcade-games.test.tsx`
- [x] 5.5 Update existing result-screen component tests to mock the self-assessment lookup so unrelated score and review assertions remain stable; verify the tests named in 5.3 and 5.4 pass

## 6. Teacher self-assessment statistics

- [x] 6.1 Add English and Greek message keys for the statistics title, participation, submitted/eligible counts, statement averages, rating distribution, activity breakdown, empty state, and aggregate-privacy note; verify `npx vitest run tests/messages.test.ts`
- [x] 6.2 Extend `LessonResults` and `getLessonResults` with eligible/submitted participation, per-statement response counts, one-decimal averages and five-value distributions, and overall/questionnaire/game/game-kind breakdowns; skip invalid stored ratings without failing the dashboard; verify the integration tests added in 6.4
- [x] 6.3 Add `src/components/admin/self-assessment-results.tsx` and render it on the lesson results page after the score/student summary and before the attempt table, with an empty state and stable test IDs; verify the page renders the section and its empty state
- [x] 6.4 Add `tests/results.integration.test.ts` cases for participation, empty statistics, statement averages and distributions, activity breakdown including Memory Match, invalid stored ratings, deleted-attempt exclusion, unchanged score statistics, and unchanged CSV export; verify `npx vitest run --config vitest.integration.config.ts tests/results.integration.test.ts`
- [x] 6.5 Add `tests/self-assessment-results.test.tsx` covering participation values, both statement groups, rating bars, activity figures, the privacy note, and the empty state; verify `npx vitest run tests/self-assessment-results.test.tsx`

## 7. Remove the AI rubric stack and update docs

- [x] 7.1 Remove the rubric provider input/method, prompt builder, schema and types, mock and OpenAI implementations, orchestrator call, validation parameter, artifact field, and publication write; verify `rg -n "rubric" src/server/generation src/server/repositories/publication.ts` returns no matches
- [x] 7.2 Remove the admin rubric service, route, editor component, lesson-page import, `src/lib/rubric.ts`, and the old admin/student rubric messages; verify `rg -n "LessonRubric|rubricUpdateSchema|parseLessonRubric|lesson-rubric-editor|lesson-rubric" src messages` finds only fixed or self-assessment references
- [x] 7.3 Remove `tests/rubric.test.ts`, `tests/rubric.integration.test.ts`, and `tests/lesson-rubric-editor.test.tsx`; update `tests/generation.test.ts`, `tests/strictify.test.ts`, `tests/openai-provider.test.ts`, and `tests/generation.integration.test.ts` to drop rubric cases; verify those test files pass
- [x] 7.4 Update `README.md` and `docs/generation.md` to describe the fixed bilingual self-assessment rubric and stop describing generated or teacher-editable rubrics; verify `rg -ni "rubric" README.md docs` only describes the fixed rubric
- [x] 7.5 Replace `e2e/lesson-rubric-and-results.spec.ts` with `e2e/self-assessment-rubric.spec.ts` covering the fixed Rubric tab, an optional self-assessment after a completed quiz or game, a stored submission, teacher statistics, no admin rubric editor, and the unchanged score; verify `npx playwright test e2e/self-assessment-rubric.spec.ts`

## 8. Integration verification

- [x] 8.1 Run `npm run lint` and resolve all new errors
- [x] 8.2 Run `npm run typecheck` and resolve all schema, route, component, and test type errors
- [x] 8.3 Run `npm test` and confirm all unit and component tests pass
- [x] 8.4 Run `npm run test:integration` against a fresh PostgreSQL database and confirm the migration creates `SelfAssessment`, drops both rubric columns, and all integration tests pass
- [x] 8.5 Run `npm run build` and confirm the production build succeeds
- [x] 8.6 Run `npx playwright test e2e/self-assessment-rubric.spec.ts e2e/student.spec.ts e2e/arcade-games.spec.ts` and confirm the new flow plus existing student and arcade flows pass
- [x] 8.7 Smoke-test a lesson with quiz and game content in both locales: the Rubric tab is fixed and read-only, the result-screen card is optional, a submission is shown on reopen, the teacher sees participation and averages, and the lesson admin page has no rubric editor

## Workflow follow-up

- Archive the change after review and implementation verification; confirm `openspec/specs/lesson-rubric/spec.md` is removed by the retirement marker and `openspec/specs/self-assessment-rubric/spec.md` is created.
- Update the ticket status and implementation summary after archive.
