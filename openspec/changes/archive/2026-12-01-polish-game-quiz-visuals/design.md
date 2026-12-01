# Design

## Context

The game and questionnaire are client components rendered inside the existing student lesson shell (`LessonTabs`). They already own all interaction state, API calls, translations, sound, and test ids; only their markup and styling are generic. The application supports light and dark themes through CSS variables on `:root` / `.dark`, and uses Tailwind with a small set of shared components. See `proposal.md` for the motivation and `specs/assessment-presentation/spec.md` for the behavioral contract.

## Goals / Non-Goals

**Goals:**

- Create a distinctive, original "assessment stage" that can wrap both the game and the questionnaire.
- Make the game read as a game: question panel, answer tiles, prize ladder, and circular lifelines.
- Keep the questionnaire calmer and more linear: progress, question, answers, navigation, result.
- Make both modes look intentional in light and dark themes.
- Preserve existing behavior, test ids, translation keys, keyboard access, and reduced-motion support.

**Non-Goals:**

- No changes to scoring, grading, attempts, lifelines, session handling, or APIs.
- No new artwork, fonts, or external assets; the stage is built from CSS.
- No redesign of the lesson shell, header, tabs, PDF, cards, resources, or rubric.
- No copying of the reference screen's background, logo, set design, or branded elements.

## Decisions

### 1. Shared CSS stage primitives, not a large component library

Add an `AssessmentStage` wrapper and a `StagePanel` in `src/components/student/assessment-stage.tsx`, backed by a small set of CSS classes in `src/app/globals.css`.

- **Why:** The two modes need the same surfaces, edges, glow, and answer-tile silhouette, but their internal layouts differ. Shared CSS variables keep the theme in one place and avoid duplicating long Tailwind chains.
- **Alternative considered:** A single generic `Assessment` component with slots. Rejected because the game and quiz have materially different information architecture and the abstraction would obscure both.
- **Theme palette:** New `--assessment-*` HSL variables on `:root` and `.dark` drive surface, panel, line, glow, and gold colours. Light mode is a cool porcelain/blue stage; dark mode is the deep navy/indigo stage that matches the reference mood without copying its background.

### 2. Original stage backdrop from gradients and rings

The stage backdrop is a layered composition of radial glows, elliptical ring lines, and a soft vignette generated with CSS gradients. No image is downloaded or bundled.

- **Why:** This avoids copyright risk and keeps the effect crisp at every viewport size.
- **Alternative considered:** A generated bitmap background. Rejected because it adds weight, needs light/dark variants, and would be harder to keep responsive.
- **Restraint:** The backdrop stays behind translucent panels so long question text and answer options keep strong contrast. Decorative layers are `aria-hidden` and do not receive pointer events.

### 3. Lozenge answer tiles with a nested border

Answer options use a clipped polygon silhouette with a 1px outer edge and a slightly inset inner fill. State is driven by CSS classes (`stage-answer--selected`, `--correct`, `--incorrect`, `--muted`) that change CSS variables rather than replacing markup.

- **Why:** The angled silhouette is the most recognizable part of the reference interface, and the nested fill gives a crisp luminous border without needing SVG.
- **Alternative considered:** Plain rounded buttons with a coloured left bar. Rejected because it would not deliver the requested interface feel.
- **Focus handling:** `clip-path` clips ordinary outlines, so focus is rendered as an inset ring on the inner fill. This keeps keyboard focus visible without breaking the silhouette.
- **Layout stability:** Tiles stay in the same grid slots when 50:50 removes options. Removed options are hidden from the grid but flagged in state, so remaining tiles keep their original order.

### 4. Game layout: stage with a right-hand ladder

On large screens the game uses a two-column grid: a dominant question/answer column and a fixed-width ladder column. On smaller screens the ladder moves below the question panel. The top bar carries progress, score, and mute; lifelines sit in their own row of circular controls.

- **Why:** This mirrors the reference's information hierarchy (question first, ladder as context) without reproducing its layout pixel for pixel.
- **Selected state:** The game adds a client-only `selectedOptionId`. It renders a neutral "selected" state immediately and only renders correct/incorrect states after the answer response. This avoids leaking correctness before the server responds.
- **Ladder:** Levels remain data-driven from `activeState.total` and `activeState.level`; no prize amounts are invented. The current level gets the gold treatment and `aria-current="step"`.

### 5. Questionnaire layout: calm stage with explicit progress

The questionnaire reuses the stage and answer tiles, but adds a progress rail, a segmented item navigator, and a single dominant question panel. Result panels reuse the same stage surfaces.

- **Why:** The quiz is an assessment, not a game show. Reusing the visual family while keeping the layout quieter protects focus and communicates progress.
- **State cues:** Current, answered, and unanswered navigator items differ by shape, icon, and `aria-current` as well as colour. Selected answers show a check indicator and a selected label.
- **Results:** The score hero, class comparison, and per-question feedback are grouped as stage panels so the result feels like the same product rather than a fallback page.

### 6. Presentation-only changes to existing components

All fetch calls, timers, sound hooks, `useReducedMotion`, translations, and test ids stay in place. New translation keys are limited to presentation labels (`selected`, `used`) and are added to both `messages/en.json` and `messages/el.json`.

- **Why:** Keeps the change low-risk and avoids touching server-authoritative behavior.
- **Tests:** Existing unit tests continue to exercise the same flows. Add focused assertions for the stage wrapper, selected state, spent lifeline state, and ladder emphasis so the presentation contract has regression coverage.

## Risks / Trade-offs

- **Clipped focus rings** → Use an inset focus ring inside the clipped tile and verify with keyboard tests.
- **Contrast in light mode** → Define explicit light-theme stage surfaces and text colours; keep decorative glow subtle and verify both themes manually and with the existing theme tests.
- **Visual state implying correctness before the server responds** → The immediate selected state uses a neutral accent; correctness/error colours appear only after the answer response.
- **CSS complexity** → Keep stage primitives in one `@layer components` block and limit animated effects; disable non-essential motion under `prefers-reduced-motion`.
- **Long question text and long options on mobile** → Use fluid padding, `break-words`, and a one-column answer grid below the `sm` breakpoint; verify no horizontal overflow.
- **Existing tests coupled to text and test ids** → Preserve all test ids and visible translation strings; add keys rather than renaming existing ones.

## Migration Plan

No data or API migration is required. The change is a client-side presentation update. Rollback is a code revert of the two assessment components, the shared stage component, the CSS additions, and the new translation keys.
