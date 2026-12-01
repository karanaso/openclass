# assessment-presentation Specification

## Purpose

Define the shared visual presentation of the game and questionnaire so both assessment modes feel like a deliberate, polished stage while remaining legible, accessible, and consistent with the product's light and dark themes.

## Requirements

### Requirement: Shared assessment stage

The game and questionnaire SHALL present their content within a shared assessment stage visual language built from layered deep-blue surfaces, thin luminous edges, warm gold emphasis, and subtle radial lighting. The stage SHALL be an original composition and SHALL NOT reproduce a third-party quiz-show set, logo, or branded background.

#### Scenario: Game and quiz share a visual family

- **WHEN** a student moves from the game tab to the quiz tab
- **THEN** both modes use the same stage surface treatment, panel borders, answer-tile shape, and typography hierarchy

#### Scenario: Original stage artwork

- **WHEN** the assessment stage is rendered
- **THEN** its backdrop and ornaments are generated from original gradients, rings, and light effects rather than copied artwork or branding

### Requirement: Game stage hierarchy

The game SHALL present the question, answer options, prize ladder, lifelines, score, and sound control in a clear visual hierarchy. The question and answer panel SHALL dominate the layout, the ladder SHALL read as a vertically ordered prize board with the current level emphasized, and lifelines SHALL appear as compact circular controls separate from the answer choices.

#### Scenario: Active game layout

- **WHEN** an active game question is shown on a wide viewport
- **THEN** the question and answers occupy the primary panel, the ladder appears as a distinct right-hand board, and the lifelines sit below the question panel as circular icon controls

#### Scenario: Ladder emphasis

- **WHEN** the student reaches a level
- **THEN** exactly that level is visually emphasized in the ladder while the other levels remain readable but subdued

#### Scenario: Mobile game layout

- **WHEN** the game is shown on a narrow viewport
- **THEN** the question, answers, lifelines, and ladder reflow without horizontal scrolling and the current level remains visible

### Requirement: Game state feedback

The game SHALL distinguish available, hovered, focused, selected, correct, incorrect, lifeline-removed, and spent-lifeline states with more than colour alone. Correct and incorrect feedback SHALL remain legible in both themes and SHALL preserve the student's selection and the revealed correct answer until the next question loads.

#### Scenario: Answer selection

- **WHEN** the student hovers or focuses an answer tile
- **THEN** the tile shows a clear border and glow change and a visible focus ring without moving the surrounding layout

#### Scenario: Correct and incorrect reveal

- **WHEN** the server returns a correct or incorrect result
- **THEN** the chosen tile shows an icon and label in addition to a success or error colour, the correct tile is identified when the answer was wrong, and the explanation panel uses the same stage styling

#### Scenario: Lifeline states

- **WHEN** a lifeline is available, spent, or its effect is active
- **THEN** its control reflects that state through icon, label, and styling, and a spent lifeline remains identifiable without relying on colour alone

#### Scenario: Removed options

- **WHEN** the 50:50 lifeline removes an option
- **THEN** the remaining options keep their positions in the answer grid and the removed option does not cause the other tiles to jump into a different order

### Requirement: Questionnaire presentation and progress

The questionnaire SHALL present each item inside the assessment stage with a prominent question panel, answer tiles in the same visual family as the game, and a progress rail that shows the current item, total items, and answered count. The item navigator SHALL distinguish the current item, answered items, and unanswered items without relying on colour alone.

#### Scenario: Active questionnaire item

- **WHEN** a student opens the questionnaire
- **THEN** the current question, its options, and the progress rail are visible in one coherent stage layout

#### Scenario: Answer selection

- **WHEN** the student selects an answer
- **THEN** the selected tile shows a check indicator, a stronger border, and a selected label in addition to colour

#### Scenario: Navigate between items

- **WHEN** the student moves between items before submitting
- **THEN** the progress rail updates, the item navigator marks the current and answered items, and previously selected answers remain visible

#### Scenario: Mobile questionnaire

- **WHEN** the questionnaire is shown on a narrow viewport
- **THEN** the stage, options, navigation, and item navigator fit without horizontal scrolling

### Requirement: Assessment result presentation

The game result and questionnaire result SHALL use the same stage language as their active states. The game result SHALL foreground the final score and offer a clear replay action, and the questionnaire result SHALL show the score, pass status, class comparison, and per-item feedback in readable stage panels.

#### Scenario: Game completion

- **WHEN** the game ends in a completed or ended state
- **THEN** the final score is the most prominent value, the outcome label is readable, and the replay action is clearly available

#### Scenario: Questionnaire result

- **WHEN** a questionnaire submission completes
- **THEN** the score, percentage, pass badge, class comparison, and per-item feedback retain the stage surfaces and remain legible in both themes

#### Scenario: Existing result

- **WHEN** a student reopens a completed questionnaire result
- **THEN** it uses the same result presentation without replaying the celebration animation

### Requirement: Assessment theme and accessibility parity

The assessment stage SHALL support both light and dark themes, SHALL maintain readable contrast for text and essential controls, SHALL expose visible focus indicators, and SHALL respect reduced-motion preferences while leaving all information available.

#### Scenario: Light theme

- **WHEN** the light theme is active on the game or questionnaire
- **THEN** the stage uses a light surface treatment with dark text and the same hierarchy of panels, tiles, and accents

#### Scenario: Dark theme

- **WHEN** the dark theme is active on the game or questionnaire
- **THEN** the stage uses a dark surface treatment with light text and the same hierarchy of panels, tiles, and accents

#### Scenario: Keyboard focus

- **WHEN** a student tabs through answer tiles, lifelines, navigation, and submission controls
- **THEN** every control receives a visible focus indicator and can be activated from the keyboard

#### Scenario: Reduced motion

- **WHEN** the student's device requests reduced motion
- **THEN** stage animations and transitions are suppressed while the same information and controls remain present
