# self-assessment-rubric Specification

## Purpose

Give every quiz and game one consistent bilingual student self-assessment that captures learning reflection and activity experience without affecting scores or stored answers.

## Requirements

### Requirement: Fixed bilingual rubric

The system SHALL use one fixed rubric for every quiz and game, made of ten statements in two sections: five learning self-assessment statements and five activity-experience statements. Each statement SHALL be rated from one to five stars, and all statements, section headings, and rating labels SHALL exist in Greek and English.

#### Scenario: Same rubric for every activity

- **WHEN** a student finishes a questionnaire or any game mode and opens the self-assessment
- **THEN** the same ten statements appear in the same two sections

#### Scenario: Bilingual content

- **WHEN** the student's selected locale is Greek or English
- **THEN** every statement, section heading, and rating label appears in that locale

#### Scenario: Fixed content

- **WHEN** a student or teacher views the rubric
- **THEN** no control adds, removes, reorders, or edits a statement

#### Scenario: Five rating choices

- **WHEN** a statement is shown
- **THEN** it offers exactly five rating choices, from one to five stars, each with a text label that identifies its value

### Requirement: Rubric tab presentation

The student Rubric tab SHALL display the fixed rubric grouped by its two sections, explain that it is a self-check that does not change the quiz or game score, and offer rating controls for the fixed statements when the student has a completed quiz or game attempt. The tab SHALL be offered for every lesson that offers questionnaire or game content.

#### Scenario: View the fixed rubric

- **WHEN** a student opens the Rubric tab
- **THEN** all ten statements and both section headings appear in the selected locale

#### Scenario: No score effect

- **WHEN** the student views the Rubric tab
- **THEN** the interface states that the rubric is a self-check and that the quiz or game result remains official

#### Scenario: Direct tab link

- **WHEN** a student opens a URL that targets the Rubric tab on a lesson with questionnaire or game content
- **THEN** the fixed rubric opens after name entry

#### Scenario: Locale switch on the tab

- **WHEN** the student switches locale while the Rubric tab is open
- **THEN** the statements and section headings update to the selected locale without leaving the tab

#### Scenario: No stored rubric needed

- **WHEN** a lesson has never had a generated or stored rubric
- **THEN** the Rubric tab still shows the fixed rubric

#### Scenario: Answer from the tab

- **WHEN** the student has a completed quiz or game attempt and opens the Rubric tab
- **THEN** every statement offers five rating choices and a submit action appears

#### Scenario: Read-only without a completed attempt

- **WHEN** the student opens the Rubric tab with no completed quiz or game attempt for the lesson
- **THEN** all ten statements appear read-only with a prompt to finish a quiz or game before rating

#### Scenario: Stored response on the tab

- **WHEN** the student opens the Rubric tab and the selected attempt already has a stored self-assessment
- **THEN** the stored ratings are shown and a second submission for that attempt is not offered

### Requirement: Rubric tab attempt selection

The Rubric tab SHALL rate the student's most recent completed questionnaire or game attempt for the current lesson, ordered by completion time, and SHALL NOT create a new attempt. It SHALL only consider attempts owned by the current student session.

#### Scenario: Latest attempt selected

- **WHEN** the student has multiple completed attempts for the lesson
- **THEN** the Rubric tab rates the attempt with the most recent completion time

#### Scenario: Quiz and games both eligible

- **WHEN** the student's most recent completed attempt is either a questionnaire or any game mode
- **THEN** the Rubric tab offers the self-assessment for that attempt

#### Scenario: No completed attempt

- **WHEN** the student has only unfinished attempts or no attempts for the lesson
- **THEN** the Rubric tab creates nothing and shows the read-only rubric with the finish-an-activity prompt

#### Scenario: Newer attempt after a submission

- **WHEN** the student completes a newer attempt after submitting a self-assessment for an older attempt
- **THEN** the Rubric tab targets the newer attempt and offers a self-assessment for it

#### Scenario: Another student's attempt

- **WHEN** another student has completed attempts for the same lesson
- **THEN** those attempts are never selected or shown in this student's Rubric tab

### Requirement: Optional self-assessment on results

The system SHALL show the fixed self-assessment as an optional card on the questionnaire result and on every game result, with a submit action and a way to skip. Submitting or skipping SHALL NOT change the attempt's score, pass status, answers, or completion state.

#### Scenario: Questionnaire result

- **WHEN** a questionnaire result is shown
- **THEN** the self-assessment card appears with all ten statements and their star controls

#### Scenario: Game results

- **WHEN** Millionaire, Speed Round, Survival, or Memory Match reaches its result state
- **THEN** the self-assessment card appears on that result

#### Scenario: Skip the self-assessment

- **WHEN** the student dismisses or leaves the card without submitting
- **THEN** the result remains fully available and no self-assessment response is stored

#### Scenario: Reopen without a response

- **WHEN** the student reopens a completed result that has no stored self-assessment
- **THEN** the optional card is still available

#### Scenario: Reopen with a response

- **WHEN** the student reopens a completed result that already has a stored self-assessment
- **THEN** the stored ratings are shown and a second submission is not offered

#### Scenario: Submitted confirmation

- **WHEN** the student submits a complete self-assessment successfully
- **THEN** the card shows a confirmation with the stored ratings and the result stays visible

#### Scenario: Graded outcome unchanged

- **WHEN** a self-assessment is submitted or skipped
- **THEN** the attempt's score, pass status, stored answers, and completion time do not change

### Requirement: Submission integrity and privacy

The system SHALL accept a self-assessment only for a completed questionnaire or game attempt owned by the current student session, SHALL require all ten ratings as whole numbers from one to five, and SHALL store at most one response per attempt. It SHALL reject incomplete ratings, unfinished attempts, another student's attempt, and an attempt from another lesson.

#### Scenario: Complete submission

- **WHEN** the student submits all ten ratings for their completed attempt
- **THEN** the system stores the ratings with the attempt and returns the stored response

#### Scenario: Incomplete or invalid ratings

- **WHEN** fewer than ten ratings or a rating outside one to five is submitted
- **THEN** the system rejects the submission and stores nothing

#### Scenario: Duplicate submission

- **WHEN** a submission is retried or repeated for an attempt that already has a response
- **THEN** the system returns the stored response and does not create or overwrite a response

#### Scenario: Unfinished attempt

- **WHEN** the student submits a self-assessment for an attempt that has no completion timestamp
- **THEN** the system rejects the submission and stores nothing

#### Scenario: Wrong owner or lesson

- **WHEN** a student submits a self-assessment for another student's attempt or an attempt from another lesson
- **THEN** the system rejects the submission without revealing or changing that attempt

#### Scenario: Read scope

- **WHEN** a student requests a self-assessment
- **THEN** only the response for their own attempt is returned and other students' ratings are never exposed

#### Scenario: Attempt deletion

- **WHEN** the teacher deletes an attempt
- **THEN** its self-assessment is deleted with it and excluded from all statistics

### Requirement: Accessible and localized rating experience

The system SHALL make every statement and rating control operable by keyboard and screen reader, SHALL preserve entered ratings when the locale changes, and SHALL respect reduced-motion preferences.

#### Scenario: Keyboard operation

- **WHEN** a student navigates the self-assessment with only the keyboard
- **THEN** every statement's five rating controls, the submit action, and the skip action are reachable and operable

#### Scenario: Screen reader announcement

- **WHEN** a rating control receives focus
- **THEN** it announces the statement, the selected value, and that the value is out of five

#### Scenario: Locale switch while rating

- **WHEN** the student changes locale while entering ratings
- **THEN** all text updates to the selected locale and the entered ratings remain selected

#### Scenario: Reduced motion

- **WHEN** the student's device requests reduced motion
- **THEN** rating and submission feedback appears without animated transitions and all information remains available

#### Scenario: Narrow screen

- **WHEN** the self-assessment is shown on a phone or tablet
- **THEN** both sections, all rating controls, and the submit and skip actions fit without horizontal scrolling
