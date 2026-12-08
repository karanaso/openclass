# Tasks

## 1. Fullscreen behavior in the Game tab

- [x] 1.1 Add a container ref and fullscreen state to `GameArcade`, including a mount-time support check using `document.fullscreenEnabled` and `element.requestFullscreen`; verify `npm run typecheck` passes and existing arcade unit tests still pass.
- [x] 1.2 Sync state with the `fullscreenchange` event, comparing `document.fullscreenElement` to the arcade container so exits through Escape or browser chrome update the control; verify with a jsdom test that dispatches `fullscreenchange`.
- [x] 1.3 Implement enter and exit actions with `requestFullscreen()` and `exitFullscreen()`, catching rejections so the inline game and its state are untouched; verify with a unit test where the request rejects.
- [x] 1.4 Apply fullscreen-only wrapper classes (full viewport, background, padding, vertical scroll) while keeping the inline `space-y-4` layout; verify the class switch in a unit test and that the mode selector and game remain reachable.

## 2. Control UI, labels, and accessibility

- [x] 2.1 Add `student.arcade.fullscreen` and `student.arcade.exitFullscreen` to `messages/en.json` and `messages/el.json`, matching the existing PDF viewer wording; verify both keys resolve in an English and a Greek render.
- [x] 2.2 Render the toggle with `Maximize2`/`Minimize2`, an accessible name that reflects the current action, `data-testid="game-fullscreen"`, and no rendering when fullscreen is unsupported; verify with unit tests for the label and the hidden unsupported state.
- [x] 2.3 Confirm the control keeps working after switching game modes while the Game tab is mounted; verify with a unit test that switches modes and asserts the control is still present and the active mode unchanged.

## 3. Integration and verification

- [x] 3.1 Extend `tests/arcade-games.test.tsx` with the fullscreen scenarios and run `npm test` to confirm the new tests and the existing arcade tests pass.
- [x] 3.2 Add an e2e smoke check in `e2e/arcade-games.spec.ts` that the fullscreen control is visible on the Game tab and the selected mode remains active after activating it; verify with `npx playwright test e2e/arcade-games.spec.ts`.
- [x] 3.3 Run `npm run lint`, `npm run typecheck`, and `npm run build` and confirm all pass.

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived spec includes the new fullscreen requirements.
