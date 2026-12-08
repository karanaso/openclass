# Design

## Context

`Lesson.retakeEnabled` defaults to `false` and is checked in the quiz submission route, the questionnaire service, and the student UI. No admin screen exposes the flag, so the normal student experience is a single attempt. When the flag is enabled, the current UI still sets `showResult` to false on reload, which starts a fresh quiz instead of showing the previous result.

`createAttempt` already enforces idempotency through the unique `(lessonId, idempotencyKey)` constraint and returns the existing attempt when the same key is retried. The questionnaire result already supports a retake button and resets local answers when selected.

See `proposal.md` for motivation and the delta spec for required behavior.

## Goals / Non-Goals

**Goals:**

- Make quiz retakes an unconditional product capability with no hidden per-lesson flag.
- Keep the latest result visible when a completed quiz is reopened.
- Reuse the existing attempt creation and idempotency path.
- Remove the obsolete retake setting cleanly from the data model and code.

**Non-Goals:**

- Adding a teacher-facing retake setting.
- Limiting retake counts or spacing retakes over time.
- Changing game replay behavior.
- Changing how attempts are counted in results or class statistics.

## Decisions

### Remove the retake flag instead of hard-coding it to true

The flag will be removed from the Prisma model, the quiz submission route, the questionnaire service input, the student lesson read model, and the UI props. Hard-coding the existing branch to `true` would leave a dead column and a misleading configuration path.

Migration: add a Prisma migration that drops `Lesson.retakeEnabled`. Existing rows lose only an unused boolean.

Alternative considered: keep the column and set its default to true. Rejected because it preserves a setting no one can change and keeps conditional code that no longer serves a purpose.

### Show the latest result first when reopening the quiz

`Questionnaire` will initialize `showResult` from `Boolean(existingResult)` regardless of any retake setting. The result screen will always render the Retake action. This matches the clarified behavior and prevents an accidental new attempt just from opening the tab.

The existing completed-result data already comes from the latest completed questionnaire attempt for the student in `loadLessonForStudent`, so no new query is needed.

Alternative considered: keep starting a new attempt immediately when a result exists. Rejected because reopening would silently discard the visible result and create attempts the student did not intend.

### Keep attempt creation client-triggered and idempotent

`retake()` will clear answers, result state, celebration state, and the current item, then generate a new idempotency key. No request is sent until the student submits. The server will always grade and insert a new attempt; retries with the same key continue to return the first stored attempt via `createAttempt`.

This keeps the existing draft autosave and submission paths intact and avoids a new server endpoint for starting an attempt.

### Add a dedicated Retake label

The result action will use a new `student.retakeQuiz` message in Greek and English instead of reusing the start-quiz label, so the action clearly describes what happens.

## Risks / Trade-offs

- **Unlimited attempts can inflate lesson and class statistics** → This is the requested behavior, and the existing result and dashboard rules already count every completed attempt; teachers can see attempt counts and per-student attempt totals.
- **Dropping a database column is forward-only** → The flag is unused and not exposed, so rollback can re-add it with a default if a previous build must run again. No attempt data is affected.
- **A retake could accidentally reuse the previous idempotency key** → `retake()` regenerates the key explicitly, and tests will cover a second submission creating a distinct attempt.
- **Reopening with an in-progress draft and a completed result** → The completed result takes precedence, matching the result-first decision; submission deletes any lingering draft as it does today.

## Migration Plan

1. Update the Prisma schema and add the migration that drops `Lesson.retakeEnabled`.
2. Deploy the code and run `prisma migrate deploy`.
3. Verify a student can open a completed quiz, see the latest result, retake it, and leave both attempts in the teacher dashboard.
4. Roll back by redeploying the previous code and re-adding the flag column with its previous default if required.

## Open Questions

None.
