# Tasks

## 1. Browser identity storage helper

- [x] 1.1 Add `src/lib/student-identity.ts` with a single `lessonlab:student-identity` JSON record, `StudentIdentity`, and `readStudentIdentity` / `writeStudentIdentity` / `clearStudentIdentity`. Reads must normalize values with the existing name helpers and return `null` for malformed, empty, or oversized data; all access must be guarded for server rendering and wrapped in `try/catch`. Verify by adding `tests/student-identity.test.ts` covering a round trip, normalization, missing/invalid records, and storage calls that throw, then run `npx vitest run tests/student-identity.test.ts`.

## 2. Save and prefill on the student entry form

- [x] 2.1 Update `src/components/student/name-entry-form.tsx` to read the saved identity after mount and prefill both fields, keeping the existing `defaultName` / `defaultSchool` props as the server-rendered fallback. Verify with new `tests/name-entry-form.test.tsx` cases: a saved record prefills both fields after mount, an invalid record is ignored, and a throwing `localStorage` leaves the form usable.
- [x] 2.2 After a successful session POST, save the normalized `name` and `school` returned by the response before `router.refresh()`, falling back to trimmed submitted values when the response body is unusable. Verify with a `tests/name-entry-form.test.tsx` case that inspects the stored record after submission.
- [x] 2.3 Document the browser-stored school/name and the "Change name" forget action in `docs/access-codes.md`. Verify the documented behavior matches the implemented entry and clearing flow.

## 3. Remove name/school cookies from session handling

- [x] 3.1 Remove the `student_name` / `student_school` readers and cookie options from `src/server/auth/student.ts`, and update `src/app/[locale]/s/[token]/page.tsx` to stop reading them and use the current session values as fallbacks instead. Verify with `npm run typecheck` and a grep that no code reads the removed helpers.
- [x] 3.2 Update `src/app/api/s/[token]/session/route.ts` to set only the signed `student_session` cookie, keep returning normalized `name` and `school` in the response body, and expire the legacy name/school cookies on both POST and DELETE. Update `tests/student.integration.test.ts` to assert the session still contains the school, the name/school cookies are expired rather than populated, and DELETE clears the session and legacy cookies; run `npm run test:integration -- tests/student.integration.test.ts`.

## 4. Show school and name in the lesson header

- [x] 4.1 Pass `session.school` from `src/app/[locale]/s/[token]/lesson/[lessonId]/page.tsx` into `LessonTabs` and render the school plus the existing welcome name in a wrapping identity line with a stable test id and the existing `schoolLabel` translation for accessibility. Verify in `e2e/student.spec.ts`: both values are visible after entry and remain visible after switching tabs.
- [x] 4.2 Add an e2e assertion that the header identity does not cause horizontal scrolling at a phone width with long school/name values. Verify with the targeted Playwright test.

## 5. Clear the saved identity on Change name

- [x] 5.1 Update `LessonTabs.changeName()` to clear the localStorage identity before calling `DELETE /api/s/[token]/session` and refreshing, so the next entry starts empty even if the request fails. Verify with an e2e flow: enter a student, click "Change name", assert the stored record and session cookie are gone and the entry fields are empty, then enter a new name and confirm it saves again.

## 6. Integration verification

- [x] 6.1 Update the returning-browser e2e scenario in `e2e/student.spec.ts` to assert the identity is stored in localStorage, clearing only `student_session` still prefills both fields, and no `student_school`/`student_name` cookie is used. Verify with `npx playwright test e2e/student.spec.ts`.
- [x] 6.2 Run the full verification set: `npm test`, `npm run test:integration`, `npm run typecheck`, `npm run lint`, and the targeted `e2e/student.spec.ts` flow. All must pass.

## Workflow follow-up

- Archive the change after review and a successful apply.
- Verify the archived spec reflects the localStorage persistence and lesson-header requirements.
