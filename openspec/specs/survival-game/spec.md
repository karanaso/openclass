# survival-game Specification

## Purpose

Add an endurance review mode where students protect three lives across a shuffled question run while building a correct-answer streak.

## Requirements

### Requirement: Survival start

The system SHALL start a Survival session with three lives, a shuffled ordering of the lesson's game questions, zero score, and a zero streak, and SHALL display the current question, lives, score, and streak.

#### Scenario: Start Survival

- **WHEN** a student selects Survival for a lesson with game questions
- **THEN** the system creates a Survival attempt and shows the first shuffled question with three lives, zero score, and zero streak

#### Scenario: No game questions

- **WHEN** a student selects Survival for a lesson without game questions
- **THEN** the system creates no attempt and reports that Survival has no questions for this lesson

#### Scenario: Shuffled order is stable

- **WHEN** an active Survival session is resumed
- **THEN** the remaining questions follow the same shuffled order stored when the session began

#### Scenario: No answer key in active state

- **WHEN** the client receives an active Survival question
- **THEN** the payload contains no correct-option flag, explanation, or answer key

### Requirement: Correct answers build score and streak

The system SHALL increase the score by one and the current streak by one for each correct Survival answer, and SHALL update the best streak when the current streak exceeds it.

#### Scenario: Correct answer

- **WHEN** the student answers the current Survival question correctly
- **THEN** the score and current streak each increase by one, the best streak is updated when needed, and the next question is offered

#### Scenario: Best streak retained

- **WHEN** the student's current streak is lower than the best streak
- **THEN** the best streak remains at its previous maximum

#### Scenario: Client cannot submit score or streak

- **WHEN** a client includes a score, life count, or streak in an answer request
- **THEN** the server ignores those values and stores only the values it calculated

### Requirement: Wrong answers cost a life

The system SHALL deduct one life for an incorrect Survival answer, reset the current streak to zero, reveal the correct option and explanation, and advance to the next question when lives remain.

#### Scenario: Wrong answer with lives remaining

- **WHEN** the student answers incorrectly and has more than one life
- **THEN** the life count decreases by one, the streak resets to zero, and the next question is offered

#### Scenario: Wrong answer on the final life

- **WHEN** the student answers incorrectly with one life remaining
- **THEN** the life count becomes zero and the run ends

#### Scenario: Wrong answer still records the response

- **WHEN** an incorrect Survival answer is accepted
- **THEN** the attempt stores that answer, the selected option, and its incorrect result

### Requirement: Survival end conditions

The system SHALL end a Survival run when the student reaches zero lives and SHALL complete it when every question has been answered, recording the score, maximum score, percentage, lives, and best streak.

#### Scenario: Out of lives

- **WHEN** the student's last life is lost
- **THEN** the run ends with the score and best streak earned so far

#### Scenario: Question bank exhausted

- **WHEN** the student answers the final question with at least one life remaining
- **THEN** the run completes with the score, maximum score, and percentage

#### Scenario: Completed record

- **WHEN** a Survival run ends or completes
- **THEN** the stored attempt contains its score, maximum score, percentage, remaining lives, and best streak

#### Scenario: Answer after the run ends

- **WHEN** the student submits an answer after the run has ended
- **THEN** the system rejects it and leaves the stored result unchanged

### Requirement: Survival resume

The system SHALL restore an active Survival run after a reload with the same question index, score, remaining lives, current streak, and best streak.

#### Scenario: Reload mid-run

- **WHEN** the student reloads during an active Survival run
- **THEN** the same question, score, lives, current streak, and best streak are restored

#### Scenario: Abandoned run expires

- **WHEN** the student returns after the game session expiry period
- **THEN** the old run cannot continue and the student is offered a new Survival run

### Requirement: Survival review

The system SHALL show the final score, best streak, and a review of the questions answered, including the student's selection, the correct option, the explanation, and the source page.

#### Scenario: Review a completed or ended run

- **WHEN** a Survival run completes or ends
- **THEN** the student sees the final score, best streak, and each answered question's outcome and explanation

#### Scenario: Unanswered questions in review

- **WHEN** a Survival run ended before every question was answered
- **THEN** unanswered questions are identifiable as not reached and do not show a student selection

### Requirement: Survival has no lifelines

The system SHALL NOT offer the Millionaire 50:50 or ask-the-audience lifelines in Survival.

#### Scenario: No lifeline controls

- **WHEN** an active Survival run is shown
- **THEN** the interface offers no lifeline controls and the server rejects lifeline actions for the attempt
