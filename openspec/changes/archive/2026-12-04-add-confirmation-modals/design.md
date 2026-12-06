# Design

## Context

See `proposal.md` and the delta specs under `specs/`. The admin UI is a set of client components that call route handlers directly with `fetch`. Today, seven places call `window.confirm()` and several destructive actions (lesson regeneration/retry, cancellation) have no confirmation at all. The account directory already has a bespoke overlay dialog with typed-username confirmation; the UI kit has `Button`, `Card`, `Alert`, and `Input` but no dialog primitive.

The specs require one consistent dialog, action-specific consequence text, accessible keyboard/focus behavior, and a typed confirmation option. No API, server confirmation flag, or database schema changes are needed: existing endpoints already require `confirm: true` for class, lesson, and account deletion.

## Goals / Non-Goals

**Goals:**

- One controlled, reusable confirmation dialog used by every severe admin action.
- Keep each mutation request and its pending/error state owned by the component that performs the action.
- Preserve all existing API contracts and server-side authorization/confirmation checks.
- Make the dialog fully localizable from `messages/en.json` and `messages/el.json`.
- Keep the component testable in jsdom without relying on native browser dialogs.

**Non-Goals:**

- Changing destructive endpoints, cascade behavior, or storage cleanup.
- Adding an undo mechanism.
- Replacing the student questionnaire's "unanswered questions" navigation warning; that is not a server mutation and remains a lightweight browser prompt.
- Reworking the visual system or adding a third-party dialog library.

## Decisions

### Controlled component, not a global provider

Add `src/components/ui/confirm-dialog.tsx` exporting `ConfirmDialog`. It receives `open`, `title`, `description`, `confirmLabel`, `cancelLabel`, `pending`, `error`, optional typed-confirmation props, `onConfirm`, and `onCancel`.

Each caller keeps the target entity in state (`deleteTarget`, `pendingAction`, etc.) and renders one dialog. This keeps data ownership where the action already lives and avoids context/provider plumbing across unrelated admin trees. Alternative considered: a promise-based `useConfirm()` hook. Rejected because it hides async state and complicates typed confirmation and error display.

### Custom overlay instead of native `<dialog>`

Render a fixed full-screen overlay with `role="alertdialog"`, `aria-modal="true"`, `aria-labelledby`, and `aria-describedby`. Implement focus entry, focus restoration, Escape, backdrop click, and a Tab/Shift+Tab trap in the component. A native `<dialog>` would provide some behavior for free but `showModal()` is not available in the project's jsdom test environment, and the existing account dialog already establishes the fixed-overlay pattern. Alternative considered: `@radix-ui/react-dialog`; rejected to avoid a new dependency for one primitive.

The dialog renders as a sibling at the end of the caller's JSX, matching the existing account-admin pattern. If a future container introduces a CSS transform/filter that breaks fixed positioning, the component can add a portal without changing its public props.

### Typed confirmation is an optional mode

`confirmation?: { label: string; value: string; placeholder?: string; inputTestId?: string }` renders an input. The confirm button is disabled until the trimmed input exactly matches `value`. Account deletion uses this mode with the username; class, lesson, attempt, resource, access-number, share-link, and cancellation actions use the standard mode.

### Dialog content is action-specific, shared labels are common

Action titles/descriptions/confirm labels live next to their feature keys in `admin`, `results`, and `accountAdmin`. The dialog itself only needs `common.cancel`, `common.confirm`, and `common.close`. New keys cover regeneration/retry, cancellation, share-link revocation, and the access-number warning; existing `deleteClassConfirm`, `deleteLessonConfirm`, `deleteAttemptConfirm`, and `resourceDeleteConfirm` are reused or tightened.

### Async lifecycle

When the teacher confirms:

1. The component sets its pending flag; the dialog stays open and disables both actions.
2. On success, the component updates local state/refreshes the router and closes the dialog.
3. On failure, the dialog stays open, shows the localized error, and allows retry or cancel.
4. Cancelling clears the target and never calls `fetch`.

This means a failed request never silently closes the dialog or makes the target disappear.

### Suggested guards included

Beyond the three named actions, the same dialog guards lesson deletion, resource deletion, attempt deletion, share-link revocation, access-number regeneration, lesson cancellation, and the existing account-deletion flow. These are all data-loss or session-impacting actions found in the current admin UI.

## Risks / Trade-offs

- **Focus-trap bugs across browsers** → Keep the trap small (Tab/Shift+Tab on first/last focusable element), test it directly, and fall back to native focus movement if no focusable child exists.
- **More dialog state in each component** → Keep one target object per component and a shared pending/error pair; avoid duplicating dialog markup.
- **Longer admin code for low-risk actions** → The shared component keeps each call site to a few props; only the three highest-risk actions get richer consequence text.
- **Tests currently assert native `confirm()`** → Update component unit tests to interact with the dialog, and update Playwright specs to click the dialog's confirm button instead of accepting a browser dialog.
- **Regeneration confirmation may be considered noisy** → Keep the default action safe (cancel focused) and require one explicit confirm; this matches the request and protects manual card/question edits and AI cost.

## Migration Plan

No data or API migration. Deploying the frontend replaces browser prompts with the in-app dialog. Rollback is a frontend-only revert; existing server-side `confirm: true` checks remain compatible with both implementations. Test and e2e updates ship in the same change.
