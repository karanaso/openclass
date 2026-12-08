# Tasks

## 1. Data model and code generation

- [x] 1.1 Add the `StudentAccount` model to `prisma/schema.prisma` with unique `studentId`, `pinHash`, `name`, `normalizedName`, `school`, timestamps, `lastLoginAt`, and the `attempts` relation; verify `npx prisma format` reports no schema errors
- [x] 1.2 Add nullable `studentAccountId` and its relation plus index to `Attempt`; verify `npx prisma validate` succeeds
- [x] 1.3 Create and apply the migration with `npx prisma migrate dev --name add_student_accounts`; verify the SQL creates the table and nullable column and that `npx prisma generate` succeeds
- [x] 1.4 Implement `src/lib/student-codes.ts` with 8-digit Student ID and 6-digit PIN generation and a bounded unique-retry helper; verify unit tests cover format, range, and retry-on-collision
- [x] 1.5 Add student login throttling helpers to `src/server/auth/rate-limit.ts` with dedicated Redis keys; verify unit tests cover allow, record failure, lockout, and clear

## 2. Student account backend and session

- [x] 2.1 Extend `StudentSession` and token creation/verification in `src/server/auth/student.ts` with optional `studentAccountId` and `studentId`; verify token round-trip tests pass and legacy tokens without the claims still parse as guests
- [x] 2.2 Implement `src/server/student/accounts.ts` with create-account (validate school/name, hash PIN, retry ID collision) and login (throttle, verify PIN, update `lastLoginAt`); verify service tests cover success, invalid credentials, duplicate-ID retry, and no plaintext PIN storage
- [x] 2.3 Add `POST /api/s/[token]/account/create` and `POST /api/s/[token]/account/login` routes that resolve the share token, set the student session, and return the one-time PIN only on create; verify integration tests cover both routes, invalid token, and invalid input
- [x] 2.4 Pass optional account context from the student session through questionnaire, game, and self-assessment route handlers into attempt creation; verify integration tests show account attempts store `studentAccountId` and guest attempts leave it empty
- [x] 2.5 Update `CreateAttemptInput` and `createAttempt` in `src/server/repositories/attempts.ts` to persist `studentAccountId`; verify repository tests cover account and guest creates

## 3. Student entry experience

- [x] 3.1 Add create-account and login modes to `src/components/student/name-entry-form.tsx` without removing guest school/name entry; verify component tests cover toggling modes and guest submit
- [x] 3.2 Show the issued Student ID and PIN once after creation with a "save these codes" warning and a Continue action that refreshes into the lesson; verify a component test asserts the codes render and the PIN is not requested again
- [x] 3.3 Extend `src/lib/student-identity.ts` and the entry page to remember and prefill the Student ID (never the PIN) while keeping the existing school/name memory; verify unit tests cover valid, malformed, and missing stored records
- [x] 3.4 Display the Student ID in the lesson header and label the account sign-out/change-name action appropriately; verify component tests cover account and guest headers
- [x] 3.5 Add student account, login, code-confirmation, and sign-out strings to `messages/en.json` and `messages/el.json`; verify the app renders both locales without missing-message errors
- [x] 3.6 Add an e2e student flow that creates an account, records the codes, continues to a lesson, and logs in again in a fresh session; verify `npx playwright test e2e/student.spec.ts` passes

## 4. Results display and filtering

- [x] 4.1 Include `studentAccount` and `studentId` in `getLessonResults`, group students account-first, and update `uniqueStudents`; verify service tests cover account grouping, guest grouping, and mixed histories
- [x] 4.2 Add an optional `studentId` filter to `getLessonResults`; verify tests show matching attempts only, empty results for unknown IDs, and unchanged results when cleared
- [x] 4.3 Add Student ID columns to the lesson attempt table and per-student summary, and add a URL-backed filter form on the lesson results page; verify the page renders ID and filtered rows
- [x] 4.4 Add Student ID and optional `studentId` filtering to `getClassResults`, the class results page, and the per-student table; verify service and page tests pass
- [x] 4.5 Add a `student_id` column to lesson and class CSV exports and leave it blank for guests; verify export tests assert the header and values
- [x] 4.6 Add results filter and Student ID strings to both locale files; verify no missing-message errors on either results page

## 5. Teacher student directory

- [x] 5.1 Implement `searchStudents(ownerId, query)` in `src/server/services/student-directory.ts`, scoped to attempts in the teacher's classes, with exact numeric ID matching, normalized name contains matching, and capped rows; verify service tests cover both match types, empty query, and unknown query
- [x] 5.2 Add `src/app/[locale]/admin/students/page.tsx` with a GET search form and results table showing ID, name, school, attempts, lessons, and average; verify page tests render account and guest rows
- [x] 5.3 Add a Students navigation link to `AdminHeader` and the `nav.students` string plus page strings in both locales; verify the link appears for signed-in teachers
- [x] 5.4 Add an integration test proving a teacher searching by name or Student ID sees only students with attempts in their own classes; verify the cross-tenant scenario returns no row

## 6. Integration verification and documentation

- [x] 6.1 Update `docs/access-codes.md` or add `docs/student-accounts.md` describing the two codes, the one-time PIN rule, guest fallback, and how teachers search by ID; verify the documented flows match the shipped routes and UI
- [x] 6.2 Run `npm test`, `npm run test:integration`, `npm run typecheck`, and `npm run lint`; verify all pass
- [x] 6.3 Run the relevant Playwright suites (`e2e/student.spec.ts` and the admin/results suites); verify they pass

## Workflow follow-up

- Archive the change after review and verification are complete.
- Confirm the archived specs and ticket cost data are updated.
