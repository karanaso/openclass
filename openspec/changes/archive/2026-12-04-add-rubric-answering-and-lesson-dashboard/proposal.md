# Proposal

## Why

Students currently see the fixed self-assessment rubric in the Rubric tab as read-only text, and can only rate themselves from a quiz or game result screen. That makes the rubric tab feel like reference material instead of a usable self-assessment. Teachers also have to leave the lesson page and open a separate results page before they can see whether a lesson has any activity.

## What Changes

- Make the student Rubric tab answerable when the student has a completed quiz or game attempt for that lesson, using the same fixed ten-statement, five-star self-assessment that result screens use.
- Use the student's most recent completed attempt across questionnaire and game modes as the attempt the Rubric tab rates.
- When the student has no completed attempt, keep the Rubric tab visible but read-only, and prompt the student to finish a quiz or game before rating.
- Show an already submitted response in the Rubric tab instead of offering a second submission, matching the existing result-screen behavior.
- Add a teacher-facing dashboard summary to the admin lesson detail page, including attempt and participation figures and a link to the existing full lesson results page.
- Show a clear empty state on the lesson dashboard when the lesson has no completed attempts.
- Update Greek and English copy for the new Rubric tab states and lesson dashboard.

This change does not alter the fixed rubric statements, the attempt-scoped self-assessment data model, scoring, pass status, CSV export, or the existing full results page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `self-assessment-rubric`: The Rubric tab requirement changes from read-only presentation to an answerable self-assessment when a completed attempt exists, with a read-only state and prompt when none exists.
- `assessment-results`: The teacher lesson dashboard requirement expands so a dashboard summary is visible directly on each lesson's admin detail page, alongside the existing full results page.

## Impact

- Student lesson UI: `src/components/student/fixed-rubric.tsx`, `src/components/student/lesson-tabs.tsx`, and reuse of `src/components/student/self-assessment-form.tsx`.
- Student lesson data loading: `src/server/student/lesson-data.ts` gains the latest completed attempt and its stored self-assessment state.
- Teacher lesson UI: `src/app/[locale]/admin/lessons/[lessonId]/page.tsx` embeds a dashboard summary.
- Results read model: `src/server/services/results.ts` exposes or derives lightweight lesson summary figures for the embedded dashboard.
- Localization: `messages/en.json` and `messages/el.json`.
- Tests: unit coverage for the Rubric tab and lesson dashboard, integration coverage for latest-attempt selection, and the self-assessment end-to-end flow.
- No database migration is expected.
