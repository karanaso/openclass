# Proposal

## Why

Severe teacher actions currently rely on native browser `confirm()` dialogs or run with no confirmation at all. This is inconsistent, does not explain consequences, is easy to trigger accidentally, and cannot be styled, localized, or tested like the rest of the interface. Deleting a class, deleting a student attempt, or regenerating a lesson can destroy content that cannot be recovered.

## What Changes

- Add one reusable, accessible confirmation dialog for severe actions. It explains the consequence, marks the confirm action as destructive, and defaults to the safe choice (cancel).
- Replace native `window.confirm()` prompts with the dialog before:
  - deleting a class
  - deleting a lesson
  - deleting a student attempt/result row
  - deleting a lesson resource
  - revoking a share link
  - regenerating a lesson access number
- Add a confirmation step before recreating lesson content: regenerating a ready lesson or retrying a failed lesson explains that existing artifacts and manual card/question edits will be replaced and that generation may incur AI cost.
- Add a confirmation step before cancelling a queued or processing lesson, because the in-flight generation is discarded.
- Keep the existing typed-username safeguard for deleting another account and implement it with the same dialog component.
- Make the dialog keyboard- and screen-reader-friendly: labelled title and description, focus moved into the dialog and restored on close, `Escape` and backdrop dismissal treated as cancel, and no double submission while the action runs.
- Suggested extra guards beyond the three named actions: lesson deletion, resource deletion, attempt deletion, share-link revocation, access-number regeneration, lesson cancellation, and replaying the typed-name confirmation for account deletion. These are all included above.

## Capabilities

### New Capabilities

- `destructive-action-confirmation`: Defines the shared confirmation dialog and the rule that severe, irreversible or costly actions must be confirmed before they run.

### Modified Capabilities

- `class-management`: Class deletion uses the in-app confirmation dialog, and deleting an individual lesson requires confirmation.
- `assessment-results`: Deleting a student attempt requires confirmation that names the student record being removed.
- `lesson-generation`: Regenerating a ready lesson or retrying a failed lesson requires confirmation that explains content replacement and cost.
- `lesson-access-codes`: Regenerating a lesson's access number requires confirmation that warns the old number stops working.
- `lesson-resources`: Deleting an approved or manual resource requires confirmation before removal.
- `student-experience`: Revoking a share link requires confirmation before it takes effect.
- `lesson-ingestion`: Cancelling a queued or processing lesson requires confirmation before the in-flight generation is discarded.

## Impact

- New shared UI component under `src/components/ui/` and localized copy in `messages/en.json` and `messages/el.json`.
- Admin client components: `class-manager`, `lesson-actions`, `lesson-access-code`, `resource-manager`, `share-link-manager`, `delete-attempt-button`, and `account-admin`.
- Unit and end-to-end tests that currently accept native dialogs or expect immediate mutation.
- No API contract or database change; server-side `confirm: true` requirements remain unchanged.
