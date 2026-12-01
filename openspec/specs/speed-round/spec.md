# speed-round Specification

## Purpose

Add a timed review mode that turns the existing game question bank into a fast, repeatable challenge with server-owned deadlines and speed-based scoring.

## Requirements

### Requirement: Speed Round start

The system SHALL start a Speed Round session with the lesson's game questions in their stored order, a per-question time limit, and a display of the current question, score, and remaining time. Active payloads SHALL NOT contain correct answers or explanations.

#### Scenario: Start a Speed Round

- **WHEN** a student selects Speed Round for a lesson with game questions
- **THEN** the system creates a Speed Round attempt and shows the first question, the total question count, a zero score, and the first question's remaining time

#### Scenario: No game questions

- **WHEN** a student selects Speed Round for a lesson without game questions
- **THEN** the system creates no attempt and reports that Speed Round has no questions for this lesson

#### Scenario: No answer key in active state

- **WHEN** the client receives an active Speed Round question
- **THEN** the payload contains no correct-option flag, explanation, or answer key

### Requirement: Per-question deadline

The system SHALL enforce a fifteen-second deadline for each Speed Round question using server time, and SHALL accept an answer only when it belongs to the current question and is received before that deadline.

#### Scenario: Answer within the deadline

- **WHEN** the student submits a valid option before the current question's deadline
- **THEN** the server evaluates the answer, records the result, and reports the points earned

#### Scenario: Answer after the deadline

- **WHEN** the server receives an answer after the current question's deadline
- **THEN** the server rejects the answer as late, ends the round, and does not record an answer for that question

#### Scenario: Deadline passes without an answer

- **WHEN** the current question's deadline passes before a valid answer is accepted
- **THEN** the system ends the round with the score earned so far

#### Scenario: Client cannot extend time

- **WHEN** a client sends its own deadline, remaining time, or elapsed time with an answer
- **THEN** the server ignores the client values and uses its stored deadline

### Requirement: Speed-based scoring

The system SHALL award a correct answer a base score plus a speed bonus that decreases as the answer arrives later in the question window, SHALL award no points for an incorrect answer, and SHALL derive all scoring from server-side state.

#### Scenario: Correct answer earns base and bonus

- **WHEN** the student answers correctly before the deadline
- **THEN** the attempt score increases by the base amount plus a bonus proportional to the time remaining

#### Scenario: Incorrect answer earns no points

- **WHEN** the student answers incorrectly
- **THEN** the attempt score does not increase, the correct option and explanation are revealed, and the round advances to the next question

#### Scenario: Fast and slow correct answers differ

- **WHEN** two correct answers are submitted at different points in their question windows
- **THEN** the earlier answer earns more points than the later answer

#### Scenario: Client cannot submit a score

- **WHEN** a client includes a score or bonus in an answer request
- **THEN** the server ignores it and stores only the score it calculated

### Requirement: Speed Round progression and completion

The system SHALL advance to the next question after every correct or incorrect answer, SHALL complete the round when the final question is answered before its deadline, and SHALL end the round when a deadline is missed.

#### Scenario: Correct answer advances

- **WHEN** the student answers correctly and questions remain
- **THEN** the score increases and the next question is offered with a fresh fifteen-second deadline

#### Scenario: Incorrect answer still advances

- **WHEN** the student answers incorrectly and questions remain
- **THEN** the score is unchanged and the next question is offered

#### Scenario: All questions answered

- **WHEN** the student answers the final question before its deadline
- **THEN** the round completes with the earned score, maximum possible score, and percentage

#### Scenario: Repeated answer rejected

- **WHEN** the student submits a second answer for a question already recorded
- **THEN** the system rejects it and leaves the score and progression unchanged

### Requirement: Speed Round resume

The system SHALL restore an active Speed Round after a reload with the same question, score, and remaining time, and SHALL end the round if its current deadline passed while the student was away.

#### Scenario: Reload before the deadline

- **WHEN** the student reloads during an active Speed Round before the current deadline
- **THEN** the same question, score, and time remaining are restored

#### Scenario: Reload after the deadline

- **WHEN** the student reloads after the current deadline has passed
- **THEN** the round ends and the student is shown the final score and review state

### Requirement: Speed Round review

The system SHALL show the final score, maximum possible score, percentage, and a review of the questions answered, including the student's selection, the correct option, the explanation, and the source page.

#### Scenario: Review a completed or ended round

- **WHEN** a Speed Round completes or ends
- **THEN** the student sees the final score and each answered question's outcome and explanation

#### Scenario: Timed-out question has no selection

- **WHEN** the round ended because a question deadline passed
- **THEN** that question's review entry shows no student selection and identifies the correct option

### Requirement: Speed Round has no lifelines

The system SHALL NOT offer the Millionaire 50:50 or ask-the-audience lifelines in Speed Round.

#### Scenario: No lifeline controls

- **WHEN** an active Speed Round is shown
- **THEN** the interface offers no lifeline controls and the server rejects lifeline actions for the attempt
