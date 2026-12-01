# Tasks

## 1. Assessment stage foundation

- [x] 1.1 Add the light/dark `--assessment-*` palette variables and shared stage, panel, glow, ladder, lifeline, and lozenge answer-tile classes to `src/app/globals.css`, using only original gradients and CSS shapes; verify the classes compile by running `npm run build` after the components consume them.
- [x] 1.2 Create `src/components/student/assessment-stage.tsx` with reusable `AssessmentStage` and `StagePanel` wrappers that expose the shared stage surface and an `assessment-stage` test id; verify it renders by adding a focused unit test that asserts the wrapper and panel classes.
- [x] 1.3 Add the presentation-only `selected` and `used` labels to both `messages/en.json` and `messages/el.json`; verify with `npx vitest run tests/messages.test.ts`.
- [x] 1.4 Add a presentation regression test in `tests/assessment-presentation.test.tsx` covering the stage wrapper, panel, and answer-tile state classes; verify with `npx vitest run tests/assessment-presentation.test.tsx`.

## 2. Game presentation

- [x] 2.1 Rebuild the game start, active, ended, expired, and failure shells around `AssessmentStage`, keeping every existing test id and recovery action; verify with `npx vitest run tests/millionaire-game.test.tsx tests/game-failure.test.ts`.
- [x] 2.2 Implement the game stage layout: top progress/score bar, dominant question panel, two-column answer grid with letter badges, circular lifelines, and a right-hand prize ladder that reflows below the question on narrow screens; verify the game unit suite still passes and check the layout at 390px and 1280px.
- [x] 2.3 Add presentation-only `selectedOptionId` handling and selected/correct/incorrect/muted answer-tile states with icons and visible labels, ensuring correctness appears only after the server response; verify with new assertions in `tests/millionaire-game.test.tsx`.
- [x] 2.4 Render available and spent lifelines distinctly with icon, label, and state styling, and highlight exactly the current ladder level with a non-colour `aria-current` cue; verify with new assertions in `tests/millionaire-game.test.tsx`.
- [x] 2.5 Restyle the game result and review panels with the stage language while keeping the score, replay action, and review content; verify with `npx vitest run tests/millionaire-game.test.tsx`.

## 3. Questionnaire presentation

- [x] 3.1 Rebuild the active questionnaire around `AssessmentStage` with a progress rail, dominant question panel, answer tiles, and a segmented item navigator; verify with `npx vitest run tests/questionnaire.test.tsx tests/questionnaire-ambience.test.tsx`.
- [x] 3.2 Add the selected answer treatment with a check icon, visible selected label, and `aria-pressed` state while preserving answer changes and keyboard operation; verify with new assertions in `tests/questionnaire.test.tsx`.
- [x] 3.3 Distinguish current, answered, and unanswered navigator items with shape, icon, and `aria-current` as well as colour; verify with new assertions in `tests/questionnaire.test.tsx`.
- [x] 3.4 Restyle the result hero, pass badge, class comparison, distribution bars, and per-question feedback with the stage panels while preserving `quiz-result`, `quiz-class-summary`, and `quiz-band-*` hooks; verify with `npx vitest run tests/questionnaire.test.tsx tests/quiz-celebration.test.tsx`.

## 4. Integration verification

- [x] 4.1 Run `npm run typecheck` and `npm test` and resolve any regressions.
- [x] 4.2 Run `npm run lint` and resolve warnings or errors introduced by the new components.
- [x] 4.3 Review the game and quiz in a browser at 390px, 820px, and 1280px in both light and dark themes; confirm no horizontal overflow, readable contrast, visible keyboard focus, and that the stage backdrop is original and does not reproduce the reference background.

## Workflow follow-up

- Archive the change after review and verification are complete.
- Re-run the relevant student end-to-end flow if the project's seeded test environment is available.
