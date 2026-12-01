# Proposal

## Why

The game and questionnaire are the two most interactive moments in a lesson, but both currently render as generic card stacks inside a plain page shell. The game in particular does not feel like a game: the ladder is a narrow text list, the lifelines look like secondary form buttons, and the question and answer panels lack the visual hierarchy of a quiz show. A more intentional presentation will make these modes feel special, help students track where they are, and bring the assessment experience in line with the rest of the product without changing how scoring or grading works.

## What Changes

- Introduce a shared assessment stage visual language for the game and questionnaire: deep navy-to-indigo surfaces, thin luminous blue edges, warm gold accents, layered glow, and subtle stage lighting.
- Redesign the game as a focused quiz-stage layout:
  - A compact top bar with question progress, score, and sound control.
  - A prominent question panel and four answer tiles with a lozenge-like silhouette, letter badges, hover/focus glow, and clear selected, correct, incorrect, and lifeline-removed states.
  - A prize ladder that reads like a game board, with the current level highlighted in gold and the remaining levels visibly dimmed.
  - Lifelines presented as circular stage controls with icons and labels, showing available/spent state at a glance.
  - A result screen that carries the stage language into score, completion, and review.
- Redesign the questionnaire as a calmer companion surface:
  - A progress rail with current item, answered count, and a segmented item navigator.
  - A strong question panel and lozenge answer tiles using the same visual family as the game.
  - Clear selected and review states, plus a result screen with score, pass badge, class comparison, and per-question feedback in the same stage styling.
- Provide first-class light and dark treatments, with strong text contrast, visible focus rings, and non-colour cues for correct/incorrect/selected states.
- Preserve all existing behavior, translations, test ids, keyboard access, reduced-motion handling, and server-authoritative scoring.
- Do not copy the reference screen's background, logo, typography, or branded set design; use only the interface ideas: a stage, a ladder, bordered answer tiles, and circular lifelines.

## Capabilities

### New Capabilities

- `assessment-presentation`: Shared visual presentation requirements for the game and questionnaire, including stage surfaces, answer tiles, progress and ladder treatment, state feedback, and theme/accessibility parity.

### Modified Capabilities

None. Scoring, grading, session, lifeline, and questionnaire behavior remain unchanged.

## Impact

- `src/components/student/millionaire-game.tsx` and `src/components/student/questionnaire.tsx` receive the new presentation.
- `src/app/globals.css` and `tailwind.config.ts` may gain shared stage, glow, and shape utilities.
- Existing unit tests for the game and questionnaire must keep passing; new tests will cover presentation state hooks and accessibility affordances.
- No API, database, routing, or dependency changes.
