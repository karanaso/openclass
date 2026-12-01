# Spec Delta

## ADDED Requirements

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
