# Spec Delta

## ADDED Requirements

### Requirement: Lesson detail dashboard

The admin lesson detail page SHALL show a dashboard summary for that lesson without requiring navigation to the separate results page. The summary SHALL include attempt count, unique student count, graded average percentage, pass rate, and self-assessment participation, and SHALL link to the full lesson results.

#### Scenario: Summary on the lesson page

- **WHEN** the owning teacher opens a lesson's admin detail page that has completed attempts
- **THEN** the page shows the lesson's attempt count, unique student count, average percentage, pass rate, and self-assessment participation

#### Scenario: Empty dashboard state

- **WHEN** the lesson has no completed attempts
- **THEN** the lesson page shows an empty dashboard state instead of zero-value statistics

#### Scenario: Link to full results

- **WHEN** the teacher views the lesson dashboard summary
- **THEN** a link opens the existing full lesson results page for that lesson

#### Scenario: Practice attempts excluded from graded figures

- **WHEN** a lesson has Memory Match practice attempts alongside graded attempts
- **THEN** the dashboard counts the practice activity separately and does not include it in the average percentage or pass rate

#### Scenario: Another teacher's lesson

- **WHEN** a teacher opens a lesson they do not own
- **THEN** the dashboard summary is not shown
