# Spec Delta

## REMOVED Requirements

### Requirement: Rubric generation during lesson generation

**Reason**: The fixed rubric is identical for every quiz and game, so no per-lesson AI generation is needed.

**Migration**: Content generation continues to produce cards, questionnaire items, and game questions only. The fixed rubric ships with the application.

### Requirement: Rubric structure and limits

**Reason**: No configurable per-lesson criteria or performance levels remain; the fixed rubric defines ten statements and a five-point scale.

**Migration**: Students rate the fixed statements after a quiz or game, and teachers review aggregate ratings instead of editing rubric structure.

### Requirement: Teacher rubric editing

**Reason**: The fixed rubric is not editable, so there is no per-lesson rubric to add, remove, or rewrite.

**Migration**: The lesson admin page no longer offers a rubric editor. Teachers review self-assessment statistics on the lesson results page.

### Requirement: Teacher edit preservation

**Reason**: Neither AI-generated nor teacher-edited rubrics remain across regeneration.

**Migration**: Regeneration no longer reads or writes rubric data, and the stored rubric fields are removed.

### Requirement: Best-effort rubric generation

**Reason**: No rubric generation request exists to fail, time out, or return invalid data.

**Migration**: Generation readiness depends only on cards, questionnaire items, game questions, and the existing best-effort topics.

### Requirement: Teacher-only rubric mutations

**Reason**: There is no rubric mutation endpoint to authenticate or protect against cross-origin requests.

**Migration**: Remove the admin rubric route. The fixed rubric remains read-only for every user.

### Requirement: Student rubric presentation

**Reason**: Replaced by the fixed bilingual self-assessment rubric and its presentation requirements.

**Migration**: The student Rubric tab shows the fixed rubric, and students can rate it on quiz and game result screens under `self-assessment-rubric`.
