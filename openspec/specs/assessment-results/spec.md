# assessment-results Specification

## Purpose

Persist every assessment attempt and give the teacher reliable per-lesson, per-student, and per-question insight without collecting unnecessary personal data.

## Requirements

### Requirement: Attempt persistence

The system SHALL store each questionnaire and game attempt with the student name, school, optional student account reference, lesson, mode, selected answers, score, maximum score, pass status, duration, locale, and timestamps. For game attempts, the system SHALL also store the game kind and the mode-specific session state.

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

#### Scenario: Account student linked

- **WHEN** an attempt is created by a student signed in to a student account
- **THEN** the attempt stores a reference to that account and its Student ID can be reported with the result

#### Scenario: Guest attempt has no account

- **WHEN** an attempt is created by a guest student
- **THEN** the attempt is stored with no student account reference and remains name-based

#### Scenario: Autosaved draft is not an attempt

- **WHEN** a student abandons an unfinished questionnaire
- **THEN** the draft is retained for resume but no completed attempt or score is recorded

### Requirement: Teacher lesson dashboard

The system SHALL show the teacher, for each lesson, the attempts with student name, Student ID when available, school, mode, game kind when applicable, score, percentage, pass status, and completion time, plus attempt count, unique student count, average score, median score, pass rate, score-band distribution, questionnaire and game counts, a per-game-kind game breakdown, practice activity counts, and a per-student performance summary.

#### Scenario: View lesson results

- **WHEN** the teacher opens a lesson's results
- **THEN** the attempt list and aggregate summary reflect all stored attempts for that lesson

#### Scenario: School visible per attempt

- **WHEN** the teacher views the attempt list
- **THEN** each attempt shows the school stored with it

#### Scenario: Student ID visible per attempt

- **WHEN** the teacher views an attempt created by an account student
- **THEN** the attempt shows that student's Student ID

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
- **THEN** each student's row shows their display name, Student ID when available, number of completed attempts, best percentage, average percentage, and most recent completion time

#### Scenario: Incomplete attempts excluded

- **WHEN** an attempt has no completion timestamp
- **THEN** it is excluded from the lesson dashboard counts, distribution, and per-student summary

### Requirement: Per-question insight

The system SHALL show, for questionnaire attempts, how many students answered each item correctly and the distribution of selected options.

#### Scenario: Difficult question identified

- **WHEN** the teacher views question statistics
- **THEN** each item shows its correctness rate and option distribution, ordered so weak items are easy to find

### Requirement: Class-level summary

The system SHALL summarize results across all lessons in a class using completed graded attempts for attempts per lesson, per-student averages and Student IDs, and pass rates, and SHALL report Memory Match practice activity separately.

#### Scenario: Class overview

- **WHEN** the teacher opens a class's results overview
- **THEN** the system shows per-lesson graded attempt counts and averages, per-lesson practice counts, and each student's Student ID when available and average across graded attempts

#### Scenario: Practice excluded from class averages

- **WHEN** a class contains Memory Match attempts alongside questionnaire or scored game attempts
- **THEN** Memory Match attempts do not change the class or per-student graded averages

### Requirement: Anonymized class statistics for students

The system SHALL compute class statistics for a lesson from completed questionnaire attempts in that lesson and SHALL return only aggregate values to a student: attempt count, average, highest, lowest, and score distribution.

#### Scenario: Same-lesson scope

- **WHEN** class statistics are requested for a lesson
- **THEN** only completed questionnaire attempts for that same lesson are included

#### Scenario: Incomplete attempts excluded

- **WHEN** an attempt has no completion timestamp
- **THEN** it is excluded from the class statistics

#### Scenario: Retakes counted

- **WHEN** a student has more than one completed attempt for the lesson
- **THEN** each completed attempt is counted in the statistics

#### Scenario: Small cohort suppressed

- **WHEN** fewer than three completed attempts exist for the lesson
- **THEN** no class statistics are returned and the student sees only their own result

#### Scenario: No identifying data

- **WHEN** class statistics are returned to a student
- **THEN** the payload contains no student names, individual attempt identifiers, normalized names, answers, or per-student scores

### Requirement: Result export

The system SHALL export a lesson's or class's results as a CSV file containing student name, Student ID when available, school, mode, game kind when applicable, score, percentage, pass status, duration, and completion time.

#### Scenario: Export CSV

- **WHEN** the teacher exports results
- **THEN** the system downloads a CSV that opens correctly with spreadsheet software and includes all attempts in scope

#### Scenario: School exported

- **WHEN** the teacher exports lesson or class results
- **THEN** every row includes the school stored with that attempt

#### Scenario: Student ID exported

- **WHEN** the teacher exports lesson or class results
- **THEN** every row from an account student includes that student's Student ID and guest rows leave it blank

#### Scenario: Game kind exported

- **WHEN** the exported results include game attempts
- **THEN** each game row identifies its game kind and whether it is a practice activity

#### Scenario: Practice score clarity

- **WHEN** the exported results include Memory Match attempts
- **THEN** their rows identify the pair-based result as practice and do not present it as a graded pass or fail

### Requirement: Result privacy and deletion

The system SHALL expose an attempt's individual result only to the teacher and to the student who created it, SHALL expose only aggregate non-identifying class statistics to a student, and SHALL let the teacher delete an individual attempt or all attempts for a lesson.

#### Scenario: Student sees only own result

- **WHEN** a student requests result data
- **THEN** the system returns only attempts tied to that student's current session or student account and lesson, plus aggregated class statistics that identify no other student

#### Scenario: Account student sees own attempts

- **WHEN** a signed-in student requests a result for an attempt linked to their account
- **THEN** the system returns that attempt and no attempt belonging to another student

#### Scenario: Teacher deletes attempt

- **WHEN** the teacher deletes an attempt
- **THEN** it is removed from lists, statistics, and exports and cannot be recovered

### Requirement: Minimal personal data

The system SHALL store for assessment only the display name, school, optional student account reference, and a one-way hash of the account PIN, and SHALL NOT collect email addresses, phone numbers, or device identifiers for assessment purposes.

#### Scenario: Stored student fields

- **WHEN** an attempt is persisted
- **THEN** the student-related data is limited to the provided display name, school, optional account reference, and the attempt's own answers and timestamps

#### Scenario: PIN never stored in plaintext

- **WHEN** a student account is persisted
- **THEN** the PIN is held only as a one-way hash and no other assessment record contains the PIN

### Requirement: Self-assessment participation summary

The lesson results dashboard SHALL show how many completed questionnaire and game attempts submitted a self-assessment, how many completed attempts were eligible, and the participation percentage. It SHALL show an empty state instead of zero-value statistics when no response exists.

#### Scenario: Participation summary

- **WHEN** completed attempts exist and at least one self-assessment was submitted
- **THEN** the dashboard shows the submitted count, eligible attempt count, and participation percentage

#### Scenario: Empty self-assessment state

- **WHEN** no completed attempt has a self-assessment
- **THEN** the dashboard shows an empty state for self-assessment statistics

#### Scenario: Every attempt counted once

- **WHEN** a student completes multiple attempts for the lesson
- **THEN** each completed attempt counts once as eligible and at most once as submitted

#### Scenario: Deleted attempt excluded

- **WHEN** the teacher deletes an attempt
- **THEN** both participation counts and all self-assessment statistics exclude it

### Requirement: Self-assessment statement statistics

The lesson results dashboard SHALL show, for each of the ten fixed statements, the number of responses, the average rating from one to five rounded to one decimal place, and the count of ratings for each star value. Statements SHALL remain grouped by their learning self-assessment and activity-experience sections.

#### Scenario: Statement summary

- **WHEN** self-assessment responses exist
- **THEN** every statement shows its response count and average rating

#### Scenario: Rating distribution

- **WHEN** self-assessment responses exist
- **THEN** the counts for one through five stars are shown and sum to the statement's response count

#### Scenario: Fixed statement order

- **WHEN** the statistics are shown
- **THEN** statements appear in their defined order within each section

#### Scenario: Partial participation

- **WHEN** only some eligible attempts submitted a self-assessment
- **THEN** only submitted responses contribute to statement counts and averages

### Requirement: Self-assessment activity breakdown

The lesson results dashboard SHALL show self-assessment averages and response counts for all responses together and separately for questionnaire attempts, game attempts, and each game kind, so quiz and game results can be compared.

#### Scenario: Quiz versus game

- **WHEN** both questionnaire and game self-assessments exist
- **THEN** overall, questionnaire, and game figures appear

#### Scenario: Per game kind

- **WHEN** self-assessments exist for more than one game kind
- **THEN** each game kind's response count and average appear separately

#### Scenario: Activity without responses

- **WHEN** an activity has no self-assessment responses
- **THEN** it is omitted from the activity breakdown

#### Scenario: Practice included

- **WHEN** Memory Match self-assessments exist
- **THEN** they appear under the game and Memory Match figures without changing graded score statistics

### Requirement: Self-assessment separated from grading

Self-assessment data SHALL remain separate from scores, pass status, graded averages, score distributions, class statistics, and result exports. Submitting or skipping a self-assessment SHALL NOT change any graded result, and self-assessment statistics SHALL expose aggregate ratings only.

#### Scenario: Grading statistics unchanged

- **WHEN** self-assessments are submitted
- **THEN** lesson and class score statistics equal those of the same attempts without self-assessments

#### Scenario: Student result unchanged

- **WHEN** a student submits a self-assessment
- **THEN** their score, pass badge, and answer review do not change

#### Scenario: Export unchanged

- **WHEN** the teacher exports lesson or class results
- **THEN** the CSV columns and values remain the same and contain no self-assessment ratings

#### Scenario: Aggregate privacy

- **WHEN** self-assessment statistics are shown
- **THEN** they contain no student names, schools, attempt identifiers, or individual ratings

### Requirement: Student ID in results and filtering

The system SHALL display the Student ID in every teacher result surface and SHALL let the teacher filter lesson and class results by Student ID.

#### Scenario: Filter lesson results by Student ID

- **WHEN** the teacher enters a Student ID on a lesson results page
- **THEN** the dashboard lists only attempts linked to that Student ID and recomputes the summary for those attempts

#### Scenario: Filter class results by Student ID

- **WHEN** the teacher enters a Student ID on a class results page
- **THEN** the per-student summary shows only that student and the lesson figures reflect that student's attempts

#### Scenario: Unknown Student ID filter

- **WHEN** the filter value matches no attempt in scope
- **THEN** the dashboard shows an empty state and no unrelated attempts

#### Scenario: Clear the filter

- **WHEN** the teacher clears the Student ID filter
- **THEN** the dashboard returns to all attempts in scope

#### Scenario: ID shown in every surface

- **WHEN** the teacher views a lesson attempt list, per-student summary, class summary, or exported CSV
- **THEN** the Student ID is present wherever the row belongs to an account student
