# Proposal

## Why

Students currently open a lesson straight into the full source PDF. They have no quick orientation to what the lesson covers, and a class share link shows only lesson titles and page counts. The uploaded PDF already contains the material needed for a concise overview, so the app can produce one during generation and surface it before the heavier study modes.

## What Changes

- Generate a concise, source-grounded lesson summary in Greek and English from the extracted PDF text during content generation.
- Store the summary with the lesson and replace it atomically with the other generated artifacts when a lesson is regenerated.
- Add a Summary tab as the first student lesson tab and select it when a lesson opens. The PDF tab moves to second position and remains available.
- Show a short, localized summary preview under each lesson in a class share-link list; the full summary remains on the lesson page.
- Keep existing READY lessons without a summary working unchanged: the Summary tab is hidden until they are regenerated or retried. No backfill job is included.
- Do not add teacher editing for summaries, separate summary endpoints, or changes to the PDF viewer itself.

**BREAKING**: When a lesson has a summary, the first tab and initial view are now Summary instead of the source PDF.

## Capabilities

### New Capabilities

- `lesson-summary`: AI-generated, bilingual, source-grounded lesson summaries; their storage, validation, localization fallback, and student presentation.

### Modified Capabilities

- `lesson-generation`: the generated artifact set, grounding, bilingual completeness, validation, and atomic regeneration now include the lesson summary.
- `student-experience`: the lesson tab order and default tab include Summary first, and class share-link lesson lists show a short summary preview.
- `localization`: the localized generated content requirement now covers the lesson summary.

## Impact

- Database: add a nullable `summary` JSON column to `Lesson` with a Prisma migration; no backfill.
- Generation: extend provider types, schemas, prompts, mock and OpenAI providers, orchestration, and publication to produce and store the summary; bump the prompt version; include summary usage in generation job totals.
- Student experience: expose the summary through `loadLessonForStudent`, add a Summary tab and presentation component, and render previews on the class share page.
- Localization: add Greek and English labels, fallback text, and preview copy.
- Tests and docs: extend generation, provider, student data, tabs, class-link, and e2e coverage; update generation documentation and the README feature list.
- No new runtime dependencies.
