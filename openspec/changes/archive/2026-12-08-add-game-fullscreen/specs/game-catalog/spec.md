# Spec Delta

## ADDED Requirements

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
