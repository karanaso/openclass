# Spec Delta

## MODIFIED Requirements

### Requirement: Attempt persistence

The system SHALL store each questionnaire and game attempt with the student name, school, lesson, mode, selected answers, score, maximum score, pass status, duration, locale, and timestamps. For game attempts, the system SHALL also store the game kind and the mode-specific session state.

#### Scenario: Questionnaire attempt stored

- **WHEN** a questionnaire is submitted
- **THEN** one attempt record is stored with the graded answers and summary values

#### Scenario: Game attempt stored

- **WHEN** a game session ends
- **THEN** an attempt record is stored with its game kind, score, session state, and the answers given when the mode records answers

#### Scenario: Memory Match practice stored

- **WHEN** a Memory Match session ends or completes
- **THEN** an attempt record is stored as a practice activity with its pair count, moves, duration, and matched-pair progress, without question answer rows

#### Scenario: School captured from the session

- **WHEN** an attempt is created
- **THEN** it stores the school supplied at student entry for that session

#### Scenario: Autosaved draft is not an attempt

- **WHEN** a student abandons an unfinished questionnaire
- **THEN** the draft is retained for resume but no completed attempt or score is recorded

### Requirement: Teacher lesson dashboard

The system SHALL show the teacher, for each lesson, the attempts with student name, school, mode, game kind when applicable, score, percentage, pass status, and completion time, plus attempt count, unique student count, average score, median score, pass rate, score-band distribution, questionnaire and game counts, a per-game-kind game breakdown, practice activity counts, and a per-student performance summary.

#### Scenario: View lesson results

- **WHEN** the teacher opens a lesson's results
- **THEN** the attempt list and aggregate summary reflect all stored attempts for that lesson

#### Scenario: School visible per attempt

- **WHEN** the teacher views the attempt list
- **THEN** each attempt shows the school stored with it

#### Scenario: Empty results

- **WHEN** no attempts exist for a lesson
- **THEN** the dashboard shows an empty state rather than zero-value statistics presented as real data

#### Scenario: Unique students counted

- **WHEN** a student has multiple completed attempts for the same lesson
- **THEN** the unique-student count includes that student once while the attempt count includes every completed attempt

#### Scenario: Score distribution shown

- **WHEN** completed graded attempts exist for a lesson
- **THEN** the dashboard shows how many attempts fall into each score band and keeps the bands ordered from lowest to highest

#### Scenario: Quiz and game breakdown

- **WHEN** a lesson has questionnaire attempts and game attempts of more than one kind
- **THEN** the dashboard shows the questionnaire count and the count for each game kind separately alongside the combined totals

#### Scenario: Practice games separated

- **WHEN** a lesson has Memory Match practice attempts
- **THEN** the dashboard shows their count and completion activity without including them in graded averages, pass rate, or score distribution

#### Scenario: Per-student performance summary

- **WHEN** the dashboard lists students for a lesson
- **THEN** each student's row shows their display name, number of completed attempts, best percentage, average percentage, and most recent completion time

#### Scenario: Incomplete attempts excluded

- **WHEN** an attempt has no completion timestamp
- **THEN** it is excluded from the lesson dashboard counts, distribution, and per-student summary

### Requirement: Class-level summary

The system SHALL summarize results across all lessons in a class using completed graded attempts for attempts per lesson, per-student averages, and pass rates, and SHALL report Memory Match practice activity separately.

#### Scenario: Class overview

- **WHEN** the teacher opens a class's results overview
- **THEN** the system shows per-lesson graded attempt counts and averages, per-lesson practice counts, and each student's average across graded attempts

#### Scenario: Practice excluded from class averages

- **WHEN** a class contains Memory Match attempts alongside questionnaire or scored game attempts
- **THEN** Memory Match attempts do not change the class or per-student graded averages

### Requirement: Result export

The system SHALL export a lesson's or class's results as a CSV file containing student name, school, mode, game kind when applicable, score, percentage, pass status, duration, and completion time.

#### Scenario: Export CSV

- **WHEN** the teacher exports results
- **THEN** the system downloads a CSV that opens correctly with spreadsheet software and includes all attempts in scope

#### Scenario: School exported

- **WHEN** the teacher exports lesson or class results
- **THEN** every row includes the school stored with that attempt

#### Scenario: Game kind exported

- **WHEN** the exported results include game attempts
- **THEN** each game row identifies its game kind and whether it is a practice activity

#### Scenario: Practice score clarity

- **WHEN** the exported results include Memory Match attempts
- **THEN** their rows identify the pair-based result as practice and do not present it as a graded pass or fail
