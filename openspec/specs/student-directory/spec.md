# student-directory Specification

## Purpose

Let a signed-in teacher find a student by name or Student ID across the classes that teacher owns and see that student's stable ID and performance summary.

## Requirements

### Requirement: Teacher student search

The system SHALL provide a student search in the teacher console that accepts a student name or a numeric Student ID and returns matching students who have attempts in the signed-in teacher's classes.

#### Scenario: Search by Student ID

- **WHEN** the teacher searches for a numeric Student ID that belongs to a student with attempts in the teacher's classes
- **THEN** the matching student is returned with that Student ID and a performance summary

#### Scenario: Search by name

- **WHEN** the teacher searches for a student name
- **THEN** every student whose display name contains the search text and who has attempts in the teacher's classes is returned

#### Scenario: Case and spacing insensitive

- **WHEN** the teacher searches a name with different letter case or extra spaces
- **THEN** the search still matches the same students

#### Scenario: No match

- **WHEN** the search text matches no student in the teacher's classes
- **THEN** the system shows an empty result state and discloses no student data

#### Scenario: Empty search

- **WHEN** the teacher submits an empty or whitespace-only search
- **THEN** the system performs no lookup and shows the initial state

### Requirement: Search result details

The system SHALL show each matching student's Student ID, display name, school, number of attempts, number of lessons, and average score, and SHALL let the teacher open the related lesson or class results.

#### Scenario: Account student result

- **WHEN** a matching student has an account
- **THEN** the row shows the Student ID, name, school, attempts, lessons, average, and links to that student's results

#### Scenario: Guest student result

- **WHEN** a matching student has only guest attempts and no account
- **THEN** the row shows the name, school, attempts, lessons, and average with no Student ID

#### Scenario: Multiple students share a name

- **WHEN** more than one student matches the name search
- **THEN** each matching student is listed separately with their own Student ID when available

### Requirement: Tenant-scoped student directory

The system SHALL restrict student search results to students who have attempts in classes owned by the signed-in teacher and SHALL NOT reveal students, attempts, or identifiers from another teacher's classes.

#### Scenario: Cross-tenant student hidden

- **WHEN** a student has attempts only in another teacher's classes
- **THEN** the searching teacher receives no result for that student by name or Student ID

#### Scenario: Shared student across teachers

- **WHEN** the same student has worked on lessons in more than one teacher's classes
- **THEN** each teacher sees only the attempts that belong to their own classes

#### Scenario: Unauthenticated search

- **WHEN** an unauthenticated client calls the student search
- **THEN** the system denies the request and returns no student data
