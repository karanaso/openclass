# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
