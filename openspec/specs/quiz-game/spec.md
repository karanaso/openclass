# quiz-game Specification

## Purpose

Deliver a Millionaire-style review game that keeps students engaged through animated questions, sound, lifelines, and a visible prize ladder while producing trustworthy assessment records.

## Requirements

### Requirement: Game session start

The system SHALL start a Millionaire session for a student and lesson with a question set ordered from easiest to hardest and a visible score ladder when the student selects the Millionaire mode. When the session cannot start, the system SHALL state the specific cause and the recovery action instead of showing a generic unavailable-content message.

#### Scenario: Start a game

- **WHEN** a student with a recorded name selects Millionaire from the lesson's game modes and starts
- **THEN** the system creates a Millionaire attempt and shows the first question with four answer options and the ladder

#### Scenario: No published game set

- **WHEN** the lesson has no published game question set
- **THEN** the Millionaire mode reports that this lesson has no game yet and no session is created

#### Scenario: Student session no longer valid

- **WHEN** the start request is rejected because the student session is missing, expired, or no longer matches the share link
- **THEN** the game explains that the student must re-enter their name, offers one action back to the share link's name entry, and no session is created

#### Scenario: Lesson not ready

- **WHEN** the start request is rejected because the lesson is not currently published as ready
- **THEN** the game says the lesson is still being prepared, offers a retry, and rechecks the lesson's available content

#### Scenario: Unexpected start failure

- **WHEN** the start request fails because of a server error or a network failure
- **THEN** the game shows a retryable error that does not claim the content is missing, and the start action remains available

### Requirement: Accurate game request failures

The game interface SHALL report the actual reason a start, answer, or lifeline request failed and SHALL NOT describe an expired session, a not-ready lesson, a missing game set, or a transient failure as unavailable content.

#### Scenario: Session expires during play

- **WHEN** an answer or lifeline request is rejected as unauthorized
- **THEN** the game shows the session-expired explanation with the re-entry action instead of the unavailable-content message

#### Scenario: Game already ended

- **WHEN** the server reports that the current game session has ended
- **THEN** the game shows the ended state or a new-game action rather than an error

#### Scenario: Failure does not advance the game

- **WHEN** any game request fails
- **THEN** the interface does not show a new question, score change, or lifeline result that the server did not report

### Requirement: Game tab reflects current availability

The Millionaire mode SHALL stop presenting a start action after the server reports that the lesson has no game set, while leaving the other available game modes usable.

#### Scenario: No game set discovered on start

- **WHEN** a Millionaire start attempt reports that the lesson has no game questions
- **THEN** the lesson view stops offering the Millionaire mode without hiding game modes that remain available

#### Scenario: Readiness failure is temporary

- **WHEN** a Millionaire start attempt reports that the lesson is not ready and the student retries after it becomes ready
- **THEN** Millionaire starts normally without a page reload

### Requirement: Server-authoritative answers

The system SHALL deliver questions without correct answers and SHALL validate each submitted answer and calculate the score on the server.

#### Scenario: Answer payload omits correctness

- **WHEN** the client requests a game question
- **THEN** the response contains the question, options, and identifiers but no correct-option flag, explanation, or answer key

#### Scenario: Answer evaluated on server

- **WHEN** the student selects an option
- **THEN** the server records the response, determines correctness, updates the score, and returns the result

### Requirement: Game progression and scoring

The system SHALL advance the ladder after a correct answer, SHALL end the session after an incorrect answer, and SHALL record the reached level and total score.

#### Scenario: Correct answer advances

- **WHEN** the student answers correctly
- **THEN** the reached level increases, the score updates, and the next question is offered

#### Scenario: Incorrect answer ends the game

- **WHEN** the student answers incorrectly
- **THEN** the session ends, the correct option is revealed, and the attempt is stored with the reached level and score

#### Scenario: Completing the ladder

- **WHEN** the student answers the final question correctly
- **THEN** the game ends in a completed state with the maximum score

### Requirement: Lifelines

The system SHALL provide a 50:50 lifeline and an ask-the-audience lifeline, each usable once per session, with effects computed from the server-held answer key.

#### Scenario: Use 50:50

- **WHEN** the student activates 50:50
- **THEN** the server removes two incorrect options for the current question and marks the lifeline used for the rest of the session

#### Scenario: Use ask the audience

- **WHEN** the student activates ask the audience
- **THEN** the system shows a plausible audience distribution that favors but does not always guarantee the correct option, and marks the lifeline used

#### Scenario: Lifeline already used

- **WHEN** the student attempts to reuse a spent lifeline
- **THEN** the system rejects the action and the game state is unchanged

### Requirement: Animation and sound

The system SHALL animate question transitions and answer reveals and SHALL play sound effects for selection, correct, incorrect, and completion events, with a persistent mute control.

#### Scenario: Mute preference

- **WHEN** the student mutes sound
- **THEN** no further game sounds play and the preference remains muted on the next visit

#### Scenario: Reduced motion

- **WHEN** the student's device requests reduced motion
- **THEN** animated transitions are replaced with immediate state changes while all game information remains available

### Requirement: Session resume and expiry

The system SHALL allow an in-progress game to resume after a page reload and SHALL expire abandoned sessions after a configurable period.

#### Scenario: Reload mid-game

- **WHEN** the student reloads the page during an active session
- **THEN** the same question, score, and remaining lifelines are restored

#### Scenario: Expired session

- **WHEN** the student returns after the session expiry period
- **THEN** the old session cannot continue and the student is offered a new game

### Requirement: End-of-game review

The system SHALL show the final score, reached level, and a review of the questions the student answered, including the correct answers and explanations.

#### Scenario: Review answers

- **WHEN** the game ends
- **THEN** the student sees each answered question, their selection, the correct option, and the explanation

#### Scenario: Results scoped to the student

- **WHEN** a student views a game result
- **THEN** only that student's attempt is shown and no other student's answers or scores are exposed
