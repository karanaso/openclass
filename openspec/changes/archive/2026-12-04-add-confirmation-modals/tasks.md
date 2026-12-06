# Tasks

## 1. Shared confirmation dialog

- [x] 1.1 Create `src/components/ui/confirm-dialog.tsx` with `role="alertdialog"`, labelled title/description, fixed overlay, cancel-focused opening, focus restoration, Escape/backdrop cancel, Tab trap, pending/error states, and optional typed confirmation; verify by rendering it in a scratch test and confirming the focus/Escape paths work.
- [x] 1.2 Add `tests/confirm-dialog.test.tsx` covering confirm, cancel, Escape, backdrop click, typed-confirmation mismatch, pending disable, and focus restoration; verify with `npx vitest run tests/confirm-dialog.test.tsx`.
- [x] 1.3 Add dialog, regeneration, cancellation, and share-link revocation copy to `messages/en.json` and matching Greek copy to `messages/el.json`; verify locale key parity with `npx vitest run tests/messages.test.ts`.

## 2. Class and lesson deletion

- [x] 2.1 Replace `window.confirm()` in `src/components/admin/class-manager.tsx` with the shared dialog, holding the target class in state and keeping the dialog open with an error on failure; verify by adding component coverage for confirm, cancel, and failed deletion.
- [x] 2.2 Replace `window.confirm()` in `src/components/admin/lesson-actions.tsx` for lesson deletion with the shared dialog; verify with a component test that delete sends `DELETE` only after confirmation and does nothing on cancel.
- [x] 2.3 Update `e2e/classes.spec.ts` to click the dialog confirm control for class deletion and add a lesson-deletion confirmation assertion; verify with `npx playwright test e2e/classes.spec.ts`.

## 3. Student attempts, regeneration, and cancellation

- [x] 3.1 Update `src/components/admin/delete-attempt-button.tsx` and its results-page call site to pass the student name, render the shared dialog, and send `DELETE` only after confirmation; verify with a component test for confirm, cancel, and failure.
- [x] 3.2 Add regeneration/retry confirmation to `src/components/admin/lesson-actions.tsx` with copy explaining content replacement, manual-edit loss, and AI cost, and add cancellation confirmation for queued/processing lessons; verify that confirm calls the correct endpoint and cancel sends no request.
- [x] 3.3 Add or extend `tests/lesson-actions.test.tsx` for delete, regenerate, retry, and cancel dialog paths; verify with `npx vitest run tests/lesson-actions.test.tsx`.

## 4. Resources, access numbers, and share links

- [x] 4.1 Replace `window.confirm()` in `src/components/admin/resource-manager.tsx` with the shared dialog and keep row-level pending/error behavior; update `tests/resource-manager.test.tsx` to interact with the dialog and verify with `npx vitest run tests/resource-manager.test.tsx`.
- [x] 4.2 Replace `window.confirm()` in `src/components/admin/lesson-access-code.tsx` with the shared dialog and the old-number warning; update `tests/lesson-access-code.test.tsx` and verify with `npx vitest run tests/lesson-access-code.test.tsx`.
- [x] 4.3 Replace `window.confirm()` in `src/components/admin/share-link-manager.tsx` with the shared dialog and add component coverage for confirm and cancel; verify the revoke request is sent only after confirmation.
- [x] 4.4 Update `e2e/lesson-access-codes.spec.ts` to click the dialog confirm control instead of accepting a browser dialog; verify with `npx playwright test e2e/lesson-access-codes.spec.ts`.

## 5. Account-deletion dialog reuse

- [x] 5.1 Refactor `src/components/admin/account-admin.tsx` to use the shared dialog in typed-confirmation mode while preserving the username input and existing test ids; verify with `npx vitest run tests/account-admin.test.tsx` and `npx playwright test e2e/account-administration.spec.ts`.

## 6. Integration verification

- [x] 6.1 Confirm no admin component still calls `window.confirm()` and that the questionnaire navigation warning remains untouched; verify with a repository grep and `npx vitest run tests/questionnaire.test.tsx`.
- [x] 6.2 Run `npm run lint`, `npm run typecheck`, and `npm test` and fix any regressions.
- [x] 6.3 Run the affected end-to-end specs (`classes`, `lesson-access-codes`, `account-administration`) against a local app and confirm destructive actions require one explicit dialog confirmation.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived specs and change status.
