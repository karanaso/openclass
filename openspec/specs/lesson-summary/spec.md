# lesson-summary Specification

## Purpose

Give students a concise, source-grounded overview of each lesson in Greek and English, generated from the uploaded PDF before they enter the longer study modes.

## Requirements

### Requirement: Summary generation during lesson generation

The system SHALL generate a concise lesson summary from the extracted PDF text during content generation and SHALL store a Greek and an English variant on the lesson.

#### Scenario: Summary generated with content

- **WHEN** content generation completes for a lesson with usable extracted text
- **THEN** the lesson has a Greek summary and an English summary derived from that text

#### Scenario: Bilingual summary

- **WHEN** a summary is generated for a lesson
- **THEN** each locale variant conveys the same lesson overview and the same key facts

#### Scenario: Summary accompanies publication

- **WHEN** a newly generated lesson becomes READY
- **THEN** its summary is stored and available to students without a separate approval step

### Requirement: Summary content and grounding

The system SHALL summarize the lesson's main subject and key concepts using only facts supported by the supplied text, without adding unrelated subjects, names, numbers, or definitions.

#### Scenario: Key concepts covered

- **WHEN** the summary is generated
- **THEN** it identifies the lesson's main subject and its most important concepts and conclusions

#### Scenario: No invented facts

- **WHEN** the source text does not support a claim
- **THEN** the summary does not include that claim

#### Scenario: Concise overview

- **WHEN** a student reads the summary
- **THEN** it provides an orientation to the lesson rather than reproducing the full source document

### Requirement: Summary validation

The system SHALL reject a generated summary when either locale variant is empty after trimming or exceeds 4,000 characters, and SHALL apply the existing generation retry policy instead of publishing partial summary data.

#### Scenario: Empty variant rejected

- **WHEN** the provider returns an empty or whitespace-only summary in either locale
- **THEN** validation rejects the summary and the generation attempt is retried or fails according to the existing policy

#### Scenario: Oversized variant rejected

- **WHEN** a locale summary exceeds 4,000 characters
- **THEN** validation rejects the summary and does not publish it

#### Scenario: Valid summary published

- **WHEN** both locale variants are non-empty and within the length limit
- **THEN** the summary proceeds to publication with the lesson's other generated artifacts

#### Scenario: No partial summary

- **WHEN** the summary is invalid
- **THEN** the lesson is not published with a missing or partial summary

### Requirement: Summary storage and regeneration

The system SHALL store the summary with the lesson and SHALL replace it only when a complete new generation is published, keeping the previous summary and artifacts when regeneration fails.

#### Scenario: Previous summary kept on failure

- **WHEN** regeneration fails after a lesson already has a summary
- **THEN** the previous summary remains available to students

#### Scenario: Successful regeneration replaces the summary

- **WHEN** a new generation is validated and published
- **THEN** the lesson's summary is replaced together with its cards, questionnaire, and game content in the same publication

### Requirement: Summary availability

The system SHALL expose a summary only for a READY lesson that has one and SHALL treat a lesson without a summary as having no summary, without showing an empty or broken panel.

#### Scenario: Newly generated lesson exposes the summary

- **WHEN** a student opens a READY lesson that was generated with this capability
- **THEN** the lesson's summary is available in the student lesson view

#### Scenario: Existing lesson without a summary

- **WHEN** a student opens a READY lesson that was generated before this capability
- **THEN** the lesson remains usable and no summary is shown

#### Scenario: Lesson not ready

- **WHEN** a lesson is queued, processing, failed, or cancelled
- **THEN** its summary is not exposed to students

### Requirement: Summary locale selection

The system SHALL present the summary variant that matches the student's selected locale and SHALL fall back to the lesson's primary language when that variant is unavailable, indicating that a fallback was used.

#### Scenario: English selected

- **WHEN** the student selects English and an English summary exists
- **THEN** the English summary is shown

#### Scenario: Greek selected

- **WHEN** the student selects Greek and a Greek summary exists
- **THEN** the Greek summary is shown

#### Scenario: Missing variant fallback

- **WHEN** the selected locale variant is unavailable
- **THEN** the summary is shown in the lesson's primary language and the student sees the existing fallback notice

### Requirement: Summary presentation

The system SHALL render the full summary as readable plain text, preserving paragraph breaks when present, and SHALL NOT interpret summary text as HTML or executable content.

#### Scenario: Paragraphs rendered

- **WHEN** the summary contains paragraph breaks
- **THEN** the student sees separate readable paragraphs rather than one collapsed block

#### Scenario: Markup treated as text

- **WHEN** the summary contains characters that look like HTML
- **THEN** they are displayed as text and are not interpreted as markup

#### Scenario: Full summary on the lesson page

- **WHEN** a student opens the lesson's Summary view
- **THEN** the full stored summary is shown rather than a class-list preview
