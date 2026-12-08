# game-catalog Specification

## Purpose

Let students choose among the lesson's available game modes and give every mode a consistent, server-authoritative session lifecycle without changing the underlying lesson content.

## Requirements

### Requirement: Game mode catalog

The student Game tab SHALL present a mode catalog containing Millionaire, Speed Round, Survival, and Memory Match, SHALL show only modes whose content is available, and SHALL select a default mode without requiring a separate catalog page.

#### Scenario: Questions and cards available

- **WHEN** a lesson has game questions and at least four study cards
- **THEN** the Game tab offers Millionaire, Speed Round, Survival, and Memory Match and selects Millionaire by default

#### Scenario: Questions only

- **WHEN** a lesson has game questions but fewer than four study cards
- **THEN** the Game tab offers Millionaire, Speed Round, and Survival, does not offer Memory Match, and selects Millionaire by default

#### Scenario: Cards only

- **WHEN** a lesson has at least four study cards and no game questions
- **THEN** the Game tab offers only Memory Match and selects it by default

#### Scenario: No game content

- **WHEN** a lesson has fewer than four study cards and no game questions
- **THEN** the Game tab is not offered

### Requirement: Mode selection and direct links

The system SHALL let the student switch between available game modes without leaving the lesson and SHALL honor a direct mode link when the requested mode is available.

#### Scenario: Switch modes

- **WHEN** a student selects a different available game mode
- **THEN** that mode opens with its own session state and any session in the previous mode remains unaffected

#### Scenario: Direct mode link

- **WHEN** a student opens a lesson URL that targets the Game tab with an available mode
- **THEN** that mode opens after name entry instead of the default mode

#### Scenario: Unavailable direct mode

- **WHEN** a lesson URL targets a game mode that is not available for the lesson
- **THEN** the catalog opens with the default available mode and shows no error

#### Scenario: Mode reflected in the URL

- **WHEN** a student switches game mode
- **THEN** the lesson URL identifies the selected mode while remaining on the Game tab

### Requirement: Independent game sessions

The system SHALL keep one active session per student, lesson, and game kind, SHALL resume an active session within the expiry window, and SHALL expire abandoned sessions without affecting sessions of other kinds.

#### Scenario: Resume an active session

- **WHEN** a student reloads the lesson while a game session is active
- **THEN** the same attempt, mode, score, and mode-specific state are restored

#### Scenario: Sessions of different kinds do not collide

- **WHEN** a student has an active Millionaire session and starts Survival
- **THEN** the system creates a separate Survival attempt and leaves the Millionaire session active

#### Scenario: Abandoned session expires

- **WHEN** a student returns after the game session expiry period
- **THEN** the old session cannot continue and the student is offered a new session in that mode

#### Scenario: Replay after completion

- **WHEN** a student starts a mode after completing it
- **THEN** a new attempt is created and the completed attempt remains stored

### Requirement: Kind-aware actions and failures

The system SHALL route start, answer, flip, and state actions according to the stored game kind, SHALL reject actions that do not belong to that kind without changing state, and SHALL report the specific cause of a failed action.

#### Scenario: Action not valid for the mode

- **WHEN** a client sends a Millionaire lifeline action for a Speed Round or Survival attempt
- **THEN** the system rejects the action without changing the attempt and reports that the action is not available for that mode

#### Scenario: Session no longer valid

- **WHEN** a start or action request is rejected because the student session is missing, expired, or does not match the share link
- **THEN** the interface explains that the student must re-enter their name and offers one action back to name entry

#### Scenario: Lesson not ready

- **WHEN** a start request is rejected because the lesson is not currently ready
- **THEN** the interface says the lesson is still being prepared and offers a retry

#### Scenario: Mode content unavailable

- **WHEN** a start request is rejected because the selected mode has no usable content
- **THEN** the interface names that mode's missing content and creates no attempt

#### Scenario: Unexpected failure

- **WHEN** a start or action request fails because of a server or network failure
- **THEN** the interface shows a retryable error and does not claim that the content is missing

### Requirement: Server-authoritative session state

The system SHALL keep answer keys, scoring inputs, deadlines, lives, streaks, and memory pair identities on the server and SHALL NOT expose them in active-state payloads except where the game rules require a public result.

#### Scenario: Active payload omits answers

- **WHEN** the client requests an active Millionaire, Speed Round, or Survival question
- **THEN** the response contains the question, options, and identifiers but no correct-option flag, explanation, or answer key

#### Scenario: Client cannot set derived values

- **WHEN** a client submits an answer or action with score, life, streak, or game-kind values of its own
- **THEN** the server ignores those values and derives the result from its stored state

#### Scenario: Attempt scoped to its student

- **WHEN** a student tries to answer, flip, or resume another student's attempt or a different lesson's attempt
- **THEN** the system rejects the request without revealing or changing that attempt

### Requirement: Practice and scored game classification

The system SHALL classify Millionaire, Speed Round, and Survival as scored games and Memory Match as a practice game, and SHALL make that classification available to results consumers.

#### Scenario: Memory Match is practice

- **WHEN** a Memory Match session completes
- **THEN** the stored result is identified as a practice activity and is not treated as a pass or fail assessment

#### Scenario: Question modes are scored

- **WHEN** a Millionaire, Speed Round, or Survival session completes or ends
- **THEN** the stored result contains a score, maximum score, and percentage that results consumers can aggregate as a graded game attempt

### Requirement: Fullscreen game play

The student Game tab SHALL offer a fullscreen control for every available game mode that expands the mode selector and the active game to the browser viewport and lets the student return to the lesson layout without losing the current mode or session.

#### Scenario: Enter fullscreen

- **WHEN** a student activates fullscreen while a game mode is open
- **THEN** the browser enters fullscreen with the mode selector and active game filling the viewport and the current mode and session unchanged

#### Scenario: Exit fullscreen

- **WHEN** a student activates the fullscreen control again or leaves fullscreen through the browser
- **THEN** the Game tab returns to the normal lesson layout with the same mode and session still active

#### Scenario: Every available mode

- **WHEN** a student enters fullscreen in Millionaire, Speed Round, Survival, or Memory Match
- **THEN** the control expands that mode's play area and remains available for exiting

### Requirement: Fullscreen availability and fallback

The system SHALL attempt fullscreen only when the browser supports it and SHALL keep the game playable inline when fullscreen is unsupported or the request is rejected.

#### Scenario: Unsupported browser

- **WHEN** the student's browser does not support fullscreen
- **THEN** the Game tab remains playable inline and does not present a control that cannot work

#### Scenario: Request rejected

- **WHEN** the browser rejects a fullscreen request
- **THEN** the game continues inline in its current state without an error that interrupts play

### Requirement: Fullscreen control state and accessibility

The fullscreen control SHALL expose the current state through its label and accessible name, SHALL update when fullscreen changes outside the control, and SHALL be labeled in the student's selected locale.

#### Scenario: State reflected in the control

- **WHEN** fullscreen is entered or exited, including through Escape or the browser interface
- **THEN** the control's label and icon reflect whether the game is currently fullscreen

#### Scenario: Localized control

- **WHEN** the student selects English or Greek
- **THEN** the fullscreen control uses that locale's enter and exit labels
