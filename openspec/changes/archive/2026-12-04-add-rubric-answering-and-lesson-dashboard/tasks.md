# Tasks

## 1. Student lesson read model

- [x] 1.1 Add a `rubricAttempt` query to `loadLessonForStudent` that returns the latest completed questionnaire or game attempt for the current normalized student and lesson, ordered by completion time, with attempt id, mode, game kind, and completion time; verify with an integration test where a newer game attempt wins over an older quiz attempt.
- [x] 1.2 Return `rubricAttempt: null` when the student has no completed attempt and verify another student's completed attempt is never returned; cover both cases in the same integration test file.
- [x] 1.3 Extend the `StudentLessonData` fixtures in existing student and lesson-tabs tests with `rubricAttempt`; verify `npm run typecheck` passes.

## 2. Answerable Rubric tab

- [x] 2.1 Add an embedded mode to `SelfAssessmentForm` that suppresses its own title, optional badge, and skip action while keeping lookup, rating, submit, confirmation, and error behavior; verify with unit tests for the embedded rendering and successful submission.
- [x] 2.2 Update `FixedRubric` to accept `token`, `lessonId`, and an optional `attemptId`; render the embedded self-assessment when an attempt exists and the read-only statement list with a finish-an-activity prompt when it does not; verify unit tests cover both states and the existing read-only assertions are narrowed to the no-attempt state.
- [x] 2.3 Pass the latest `rubricAttempt` from `LessonTabs` into `FixedRubric`; verify lesson-tabs tests assert the attempt id reaches the rubric component and that the tab still appears for quiz-only and game-only lessons.
- [x] 2.4 Add Greek and English copy for the Rubric tab no-attempt prompt and the attempt context; verify `tests/messages.test.ts` still passes and both locales contain the new keys.
- [x] 2.5 Extend `e2e/self-assessment-rubric.spec.ts` to submit the rubric from the Rubric tab after a completed attempt and to confirm the read-only prompt appears before any attempt; verify the spec passes against the local app.

## 3. Lesson dashboard

- [x] 3.1 Add `getLessonDashboardSummary(ownerId, lessonId)` to the results service, returning completed attempt count, unique students, graded average, pass rate, practice count, and self-assessment submitted/eligible/participation with the existing practice exclusion rules; verify with integration tests for graded attempts, Memory Match practice, self-assessments, empty lessons, and ownership rejection.
- [x] 3.2 Create an admin `LessonDashboard` component that renders the summary metrics, an empty state when there are no completed attempts, and a link to the full lesson results page; verify with unit tests for populated, empty, and practice-excluded rendering.
- [x] 3.3 Render the dashboard summary on `src/app/[locale]/admin/lessons/[lessonId]/page.tsx` using the new read model; verify with an end-to-end check that the lesson page shows the summary for a lesson with attempts and the empty state for a lesson without attempts.
- [x] 3.4 Add Greek and English dashboard labels and empty-state copy under the results messages; verify both locale files parse and the new keys are present.

## 4. Integration checks

- [x] 4.1 Run `npm run lint` and `npm run typecheck`; verify both complete without errors.
- [x] 4.2 Run `npm test` and `npm run test:integration`; verify the new unit and integration coverage passes with the existing suites.
- [x] 4.3 Run the affected Playwright specs, including `e2e/self-assessment-rubric.spec.ts` and the admin lesson flow; verify they pass against a local instance.
