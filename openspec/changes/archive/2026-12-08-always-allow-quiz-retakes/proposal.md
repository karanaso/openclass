# Proposal

## Why

Quiz retakes are technically supported, but only behind a per-lesson `retakeEnabled` flag that no teacher-facing screen exposes. As a result, a student who finishes the quiz normally cannot try again. Retaking is a core learning behavior, so it should be available to every student without a hidden configuration step.

## What Changes

- Allow every student to submit unlimited new quiz attempts for any available lesson; no teacher toggle is required.
- Show the latest completed result when a student reopens the quiz, with a clear Retake action instead of starting a new attempt automatically.
- Start a clean attempt only when the student chooses Retake; selecting answers and submitting creates the new attempt.
- Preserve every earlier attempt so teacher results, class statistics, self-assessment participation, and exports continue to include all attempts.
- Keep submission idempotency: a retried request with the same idempotency key returns the existing attempt rather than creating a duplicate.
- **BREAKING** Remove the unused `Lesson.retakeEnabled` database column and the related gating in the quiz submission flow.
- Add bilingual copy for the Retake action.

Games, game retakes, scoring rules, self-assessment content, and the results dashboard calculations are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `questionnaire`: Attempt integrity moves from teacher-gated single attempts to always-available unlimited retakes, the completion-celebration retake scenario no longer depends on a retake setting, and a new requirement defines the retake entry point from a completed result.

## Impact

- Data model: `prisma/schema.prisma` and a migration dropping `Lesson.retakeEnabled`.
- Student quiz flow: `src/components/student/questionnaire.tsx`, `src/components/student/lesson-tabs.tsx`, and `src/server/student/lesson-data.ts`.
- Quiz submission: `src/server/student/questionnaire.ts` and `src/app/api/s/[token]/lessons/[lessonId]/questionnaire/submit/route.ts`.
- Localization: `messages/en.json` and `messages/el.json`.
- Tests: quiz component, student integration, lesson-tabs, and end-to-end quiz flows.
