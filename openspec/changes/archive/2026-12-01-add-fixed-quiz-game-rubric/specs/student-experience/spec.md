# Spec Delta

## MODIFIED Requirements

### Requirement: Lesson tabs

The system SHALL present the lesson as tabs for the source PDF, Cards, Resources, Game, Questionnaire, and Rubric in that order, SHALL select the PDF tab when the lesson opens, and SHALL show only modes that have published content, at least one approved resource, a retrievable source document, or assessable quiz or game content for the fixed Rubric tab. The Game tab SHALL be offered when the lesson has at least one game question or at least four study cards.

#### Scenario: Available modes

- **WHEN** a published lesson has cards, approved resources, game, and questionnaire content
- **THEN** the PDF, Cards, Resources, Game, Questionnaire, and Rubric tabs are usable and no separate Video tab is offered

#### Scenario: Resources follow Cards

- **WHEN** a lesson offers both Cards and Resources tabs
- **THEN** the Resources tab appears immediately after Cards and before Game, and opening it shows the approved resources

#### Scenario: No approved resources

- **WHEN** a lesson has only suggested or dismissed resources, or no resources at all
- **THEN** the Resources tab is not offered

#### Scenario: PDF opens first

- **WHEN** a student opens a READY lesson whose source document is available
- **THEN** the PDF tab is the first tab in the tab list and is the initially selected tab

#### Scenario: Lesson without source material

- **WHEN** a student opens a READY lesson whose source document cannot be retrieved
- **THEN** the PDF tab is not offered and the first available content tab is selected instead

#### Scenario: Direct tab link

- **WHEN** a student opens a URL that targets a specific tab, including the Resources tab or the Rubric tab
- **THEN** that tab opens after name entry without returning to the first tab

#### Scenario: Rubric follows Questionnaire

- **WHEN** a lesson offers both Questionnaire and Rubric tabs
- **THEN** the Rubric tab appears immediately after Questionnaire

#### Scenario: No rubric

- **WHEN** a lesson has no questionnaire items and no game content
- **THEN** the Rubric tab is not offered

#### Scenario: Rubric without questionnaire

- **WHEN** a lesson offers the Game tab but no questionnaire content
- **THEN** the Rubric tab is still offered and appears after the last available content tab

#### Scenario: Fixed rubric content

- **WHEN** the Rubric tab is offered
- **THEN** it shows the fixed bilingual self-assessment rubric and does not depend on stored per-lesson rubric data

#### Scenario: Cards-only game tab

- **WHEN** a READY lesson has at least four study cards but no game questions
- **THEN** the Game tab is offered and opens Memory Match

#### Scenario: Game mode direct link

- **WHEN** a student opens a URL that targets the Game tab with an available game mode
- **THEN** the Game tab opens with that mode selected after name entry
