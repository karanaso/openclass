# Proposal

## Why

Students currently retype their school and name when they return to a lesson link after their student session expires, and the lesson header only greets them by name. The school and name are already collected on every share link, so requiring them again adds friction in the middle of a class. The existing httpOnly name/school cookies also cannot be read by the client for instant prefill or display.

## What Changes

- Store the student's school and display name in the browser's `localStorage` after a successful name-entry submission.
- Prefill the school and name fields from `localStorage` whenever the name-entry form is shown, including after the student session expires.
- Display the student's school and name in the lesson header for the whole lesson.
- Clear the saved school and name from `localStorage` when the student chooses "Change name", so a shared device starts clean for the next student.
- Stop setting and reading the `student_name` and `student_school` cookies. The signed `student_session` cookie remains the source of truth for the active student session.
- Expire any legacy `student_name` and `student_school` cookies the next time the student starts or clears a session.
- Degrade gracefully when `localStorage` is unavailable or contains invalid data: the entry form remains usable and the student can submit normally.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `student-experience`: returning-student memory moves from name/school cookies to `localStorage`, the lesson header must show both school and name, and "Change name" must clear the remembered identity.

## Impact

- **Student entry:** `src/components/student/name-entry-form.tsx`, `src/app/[locale]/s/[token]/page.tsx`
- **Lesson header:** `src/app/[locale]/s/[token]/lesson/[lessonId]/page.tsx`, `src/components/student/lesson-tabs.tsx`
- **Session/storage:** new `src/lib/student-identity.ts`, `src/server/auth/student.ts`, `src/app/api/s/[token]/session/route.ts`
- **Documentation:** `docs/access-codes.md`
- **Tests:** `tests/student-identity.test.ts`, `tests/name-entry-form.test.tsx`, `tests/student.integration.test.ts`, `e2e/student.spec.ts`
- **Behavior migration:** students who only have the old name/school cookies keep a valid session, but their first return visit after the session expires starts with empty fields until they enter and save their details again. Legacy cookies are expired on the next session write or clear.
- **Privacy:** names and schools are non-secret but personally identifying data. `localStorage` has no automatic expiry and is readable by same-origin scripts; "Change name" is the explicit forget action. This trade-off is accepted per the request.
