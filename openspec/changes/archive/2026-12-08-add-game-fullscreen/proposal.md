# Proposal

## Why

Games are played inside the lesson page, where the surrounding tabs, header, and page chrome reduce the space available for the game and add distractions, especially on phones and classroom projectors. Students should be able to expand the game into the whole screen without leaving the lesson or losing their session.

## What Changes

- Add a fullscreen toggle to the student Game tab that applies to every game mode: Millionaire, Speed Round, Survival, and Memory Match.
- Entering fullscreen expands the mode selector and the active game into the browser's full viewport; leaving fullscreen restores the normal lesson layout.
- Keep the toggle in sync with the browser's fullscreen state, including exits triggered by Escape or the browser UI.
- Fall back to inline play when the browser does not support fullscreen or rejects the request, without showing a broken control or interrupting the game.
- Label the control in the student's selected locale (English and Greek).
- No server, API, session, scoring, or stored-data changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `game-catalog`: Adds the requirement that game play can expand to fullscreen, including the toggle behavior, state synchronization, unsupported-browser fallback, and accessibility expectations.

## Impact

- `src/components/student/game-arcade.tsx`: hosts the fullscreen container and toggle for all modes.
- `messages/en.json` and `messages/el.json`: new student-facing labels for entering and exiting fullscreen.
- `tests/arcade-games.test.tsx`: unit coverage for entering and exiting fullscreen, state synchronization, and the unsupported/rejected fallback.
- `e2e/arcade-games.spec.ts`: a smoke check that the control appears on the Game tab and does not disturb the active mode.
- No database, API route, session, or dependency changes.
