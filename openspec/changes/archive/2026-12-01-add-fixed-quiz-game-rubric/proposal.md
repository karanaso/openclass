# Proposal

## Why

The current rubric is AI-generated per lesson, teacher-editable, and shown only as reference content, so it is inconsistent across lessons and produces no comparable student reflection data. A single fixed bilingual rubric attached to every quiz and game gives students a quick self-check and gives teachers consistent, reviewable statistics without affecting scores.

## What Changes

- Replace the AI-generated per-lesson rubric with a fixed bilingual self-assessment rubric.
- The fixed rubric contains 10 star-rated statements in two sections: 5 learning self-assessment statements and 5 activity-experience statements. Each statement is rated from 1 to 5 stars.
- Show the self-assessment as an optional card on the quiz result and on every game mode result (Millionaire, Speed Round, Survival, and Memory Match). A response is stored at most once per completed attempt and never changes scores, pass status, or stored answers.
- Keep the student Rubric tab, but render the fixed rubric content instead of generated criteria and performance levels.
- Store self-assessment responses against the completed attempt and lesson, including the student's locale and the 10 ratings.
- Add a self-assessment statistics section to the teacher's lesson results page with participation, average rating per statement, rating distribution, and a quiz-versus-game breakdown.
- **BREAKING**: Remove rubric generation from the content pipeline, the teacher rubric editor and admin API, the stored `Lesson.rubric` and `Lesson.rubricEdited` fields, and the related messages, tests, and documentation.
- Add Greek and English copy for all rubric statements, scale labels, result-screen form text, and teacher statistics.

## Capabilities

### New Capabilities

- `self-assessment-rubric`: the fixed bilingual rubric definition, student rating experience on quiz and game results, response storage rules, and the fixed Rubric tab presentation.

### Modified Capabilities

- `lesson-rubric`: retire AI generation, teacher editing, and generated student rubric presentation in favor of the fixed self-assessment rubric.
- `assessment-results`: add teacher-facing self-assessment participation and per-statement rating statistics to the lesson dashboard.
- `student-experience`: update the Rubric tab behavior and availability to reflect the fixed rubric.

## Impact

- Prisma schema and migration: add a self-assessment response model, remove the lesson rubric columns.
- Generation pipeline: remove the rubric provider method, prompt, schema, normalization, orchestration step, and publication write.
- Student surfaces: quiz result, all four arcade result screens, the Rubric tab, and a new shared self-assessment component.
- Server and APIs: new student self-assessment read/submit routes, lesson result aggregation, removal of the admin rubric route and service.
- Admin surfaces: remove the lesson rubric editor; extend lesson results.
- Localization, unit/integration/E2E tests, and archived OpenSpec lesson-rubric material.
