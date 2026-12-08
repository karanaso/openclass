# Tasks

## 1. Remove the retake flag

- [x] 1.1 Remove `retakeEnabled` from the `Lesson` model in `prisma/schema.prisma` and add a migration that drops the `Lesson.retakeEnabled` column; verify `npx prisma generate` succeeds and the migration SQL contains exactly the column drop.
- [x] 1.2 Remove `retakeEnabled` from `loadLessonForStudent`, the questionnaire submission service and route, and the `Questionnaire`/`LessonTabs` props; verify `npm run typecheck` passes with no remaining references.
- [x] 1.3 Update `tests/student.integration.test.ts` so submissions no longer pass a retake flag and a second submission with a new idempotency key creates a new attempt while a repeated key returns the same attempt; verify `npx vitest run --config vitest.integration.config.ts tests/student.integration.test.ts` passes.

## 2. Result-first retakes

- [x] 2.1 Update `Questionnaire` so a completed result is shown on reopen, the Retake action always appears, and choosing it clears answers and regenerates the idempotency key without submitting; verify unit tests cover reopen, retake reset, and a second submitted attempt.
- [x] 2.2 Add `student.retakeQuiz` copy in Greek and English and use it for the result action; verify `tests/messages.test.ts` passes and both catalogs contain the key.
- [x] 2.3 Extend the quiz end-to-end flow to reopen a completed quiz, choose Retake, submit a second attempt, and verify both attempts appear in teacher results; verify the affected Playwright spec passes against a local instance.

## 3. Integration checks

- [x] 3.1 Run `npm run lint` and `npm run typecheck`; verify both complete without errors.
- [x] 3.2 Run `npm test` and `npm run test:integration`; verify the complete unit and integration suites pass.
- [x] 3.3 Run `npx playwright test e2e/student.spec.ts e2e/self-assessment-rubric.spec.ts`; verify the affected end-to-end flows pass.
