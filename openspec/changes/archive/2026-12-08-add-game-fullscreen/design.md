# Design

## Context

See `proposal.md` for motivation and `specs/game-catalog/spec.md` for the required behavior. The Game tab is rendered by `GameArcade`, which owns the mode selector and mounts one of the four game components. The project already has a fullscreen pattern in `src/components/student/pdf-viewer.tsx`: a container ref, a toggle that calls the Fullscreen API, a `fullscreenchange` listener, and `Maximize2`/`Minimize2` icons. There is no shared fullscreen hook today.

## Goals / Non-Goals

**Goals:**

- One fullscreen control that works for all four game modes and survives mode switches.
- Correct state when fullscreen is exited outside the control (Escape, browser UI).
- No broken control or interrupted game on browsers that cannot enter fullscreen.
- Localized, accessible control consistent with the existing PDF viewer affordance.

**Non-Goals:**

- A CSS-only "theater" or distraction-free mode; the request is for true browser fullscreen.
- Changing game layouts, game rules, session lifecycle, scoring, or API payloads.
- Fullscreen support for the quiz tab, cards tab, or resources.
- Remembering fullscreen preference across visits.

## Decisions

### Decision: Put the container and control in `GameArcade`

Wrap the existing mode selector and active game in one container element owned by `GameArcade`, and render the toggle in that container. This gives every mode the same control without changing the four game components, and keeps mode switching available while fullscreen.

Alternative considered: add a toggle inside each game component. Rejected because it duplicates state and markup four times and makes the control inconsistent across modes.

### Decision: Use the native Fullscreen API on the wrapper

Enter with `element.requestFullscreen()` and exit with `document.exitFullscreen()`. Add a `fullscreenchange` listener that sets state from `document.fullscreenElement === containerRef.current`, so exits through Escape or browser chrome are reflected automatically. This mirrors the proven `PdfViewer` approach.

Alternative considered: a fixed-position overlay styled to fill the viewport. Rejected because it leaves browser chrome visible and does not fulfill the fullscreen intent.

### Decision: Detect support after mount and degrade silently

Initialize a `supported` flag in an effect using `document.fullscreenEnabled` and the presence of `requestFullscreen`. Render the toggle only when supported. If a request rejects, catch it and leave the inline game and state untouched. This avoids an SSR hydration mismatch and satisfies the requirement to not show a control that cannot work.

Alternative considered: render the button always and disable it when unsupported. Rejected because a disabled control adds noise on iOS Safari and other unsupported browsers; hiding it is cleaner.

### Decision: Style the fullscreen container for scrolling

Apply fullscreen-only classes to the wrapper: a full-viewport flex column with background, padding, and `overflow-y-auto`, versus the current `space-y-4` inline layout. Content stays centered and scrollable if a game is taller than the viewport. This follows the `PdfViewer` convention of switching the container class on fullscreen state.

### Decision: Localize under the existing `student.arcade` namespace

Add `fullscreen` and `exitFullscreen` keys to `messages/en.json` and `messages/el.json` under `student.arcade`, using the same Greek wording as the PDF viewer labels. The button exposes the current action as its accessible name and uses `data-testid="game-fullscreen"` for tests.

## Risks / Trade-offs

- **iOS Safari limits fullscreen on non-video elements** → The support check hides the control there and the game stays inline, as required.
- **Fullscreen state can change outside the button** → The `fullscreenchange` listener keeps the label and icon accurate; comparing against the container avoids false positives when another element is fullscreen.
- **Game content may exceed the viewport** → The fullscreen wrapper scrolls vertically and keeps the mode selector reachable.
- **Some browsers may reject a request while another element is fullscreen** → The rejection is caught and the game continues inline without an error.

## Migration Plan

No data or API migration. Ship the component and message changes together; rollback is reverting those files and their tests. No feature flag is needed because the control is additive and hidden where unsupported.

## Open Questions

None.
