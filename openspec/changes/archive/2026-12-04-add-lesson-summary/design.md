# Design

## Context

See `proposal.md` for motivation. The current pipeline extracts page-tagged text in the worker, generates topics as a best-effort side call, then generates cards and questions per chunk. Publication replaces cards and questions atomically and marks the lesson READY. The student lesson page currently builds its tabs on the client from `StudentLessonData`, and a class share link renders the READY lessons returned by `resolveShareToken`. Existing lessons have no summary and must keep working without one.

Constraints that shape the approach:

- Generated content is bilingual, source-grounded, schema-validated, and retried through the existing generation loop.
- The summary is student-facing core content, not a teacher-curated suggestion.
- No new API surface is needed because both lesson and class data are already loaded server-side.
- Long PDFs are capped at about 48k prompt characters, so summarization needs a bounded, representative input.

## Goals / Non-Goals

**Goals:**

- Make a concise bilingual summary a required artifact of every newly generated READY lesson.
- Publish the summary atomically with cards, questions, topics, and game content.
- Select Summary first on lesson open, with the PDF immediately after it.
- Show a short, locale-aware summary preview for each lesson on a class share link.
- Keep lessons generated before this change usable without a summary or backfill.

**Non-Goals:**

- Backfilling summaries for existing READY lessons.
- Letting teachers edit or approve summaries.
- A separate summary endpoint, queue job, or generation stage.
- Chunk-by-chunk summarization and merge.
- Changing the PDF viewer, PDF tab content, or resource review flow.

## Decisions

### 1. Store the summary as bounded JSON on `Lesson`

Add `summary Json?` to `Lesson` with the shape `{ el: string, en: string }`. A dedicated `src/lib/summary.ts` owns parsing, normalization, locale selection, and preview generation. This mirrors the existing topics pattern: the summary is one small artifact that is always replaced as a whole, never queried per sentence, and has no per-row identity.

Alternative considered: a `LessonSummary` table with one row per locale. Rejected because it adds joins and CRUD without a query benefit; the summary is always read and written as a pair.

Alternative considered: a plain text column in the lesson's primary language. Rejected because the student experience must switch between Greek and English, and the existing generated-content contract is bilingual.

### 2. Generate the summary as a required artifact in the existing attempt

Add `summary(input)` to `ContentProvider` and a dedicated `buildSummaryPrompt`. Call it once per generation attempt, before the chunk loop, using the existing even page-sampling helper so a long PDF is represented from beginning to end within the prompt budget. The provider returns both locale variants; usage is added to the same `GENERATE` job totals.

The prompt requests a concise 2–4 paragraph overview of roughly 120–250 words per locale, states the lesson's primary language, requires an accurate English translation, and forbids facts not present in the source. `PROMPT_VERSION` moves from `v4` to `v5`.

A summary provider or validation failure throws inside the existing attempt, so the normal retry and final failure policy applies. This is intentionally stricter than the best-effort topics call: a newly generated READY lesson should not silently lack the first student-facing tab.

Alternative considered: make summary generation best-effort like topics. Rejected because the Summary tab is the default view when a lesson opens; hiding it after a successful generation would make the feature intermittently absent.

Alternative considered: summarize each chunk and merge. Rejected because it multiplies provider calls, complicates length control, and tends to produce repetitive or disjoint summaries.

### 3. Validate before publication and keep the previous summary on failure

Add a strict `summaryArtifactSchema` requiring trimmed, non-empty `el` and `en` strings of at most 4,000 characters each. Extend `validateGeneratedArtifacts` and `GeneratedArtifacts` to carry the summary, so publication remains one atomic operation.

`publishArtifacts` writes the summary in the same transaction that replaces cards and questions and marks the lesson READY. If validation or any provider call fails after retries, no update is made and the previous summary remains available.

Alternative considered: fall back to an extractive summary when the AI call fails. Rejected for this change because it adds a second content path and quality expectations that were not requested; the existing retry/failure behavior is already visible to teachers.

### 4. Map the summary into student data with locale fallback

`loadLessonForStudent` reads `lesson.summary`, parses it safely, chooses the variant for the student's selected locale, and falls back to the lesson's primary language when necessary. A fallback sets the existing `fallbackUsed` flag so the current warning banner is reused. The returned student data gains a nullable `summary` object; no summary means no tab and no broken panel.

The class share page already receives READY lessons from `resolveShareToken`, so it uses the same parser and locale helper. No new endpoint, token change, or additional database query is required.

Alternative considered: return raw JSON to the client and let components pick locales. Rejected because it spreads parsing and fallback rules across components and makes malformed legacy data a render risk.

### 5. Add Summary as the first tab and keep deep links working

Extend the `Tab` union with `"summary"` and make `tabOrder` start with Summary, followed by PDF, Cards, Resources, Game, Questionnaire, and Rubric. Availability depends on a non-null summary. The existing `firstAvailable` logic then selects Summary by default for new lessons and falls back to PDF for lessons without a summary.

The Summary view is a small server-rendered/plain-text component: split the summary into paragraphs on blank lines and render each as a paragraph. Text is rendered as text, never as HTML. The existing `?tab=` deep-link behavior and the fallback when a tab disappears after refresh remain unchanged.

Alternative considered: put the summary above the PDF without a new tab. Rejected because the requested experience is a distinct first tab and because class-list previews already provide an at-a-glance view.

### 6. Show a short preview in the class lesson list

Use `summaryPreview(text, 200)` to flatten whitespace, truncate at a word boundary, and append an ellipsis when needed. The class page shows this preview below each lesson title, next to the existing page count, using the same locale selection and fallback as the lesson page. Lessons without a summary keep the existing title/page-count row unchanged.

Alternative considered: render the full summary for every lesson inline. Rejected because a class list can contain many lessons and would become a wall of text; the full summary is one click away.

### 7. Keep mock and OpenAI providers in parity

The mock provider produces a deterministic bilingual summary from the sampled lesson sentences so tests and local development do not need an AI key. The OpenAI provider adds a `summary` method using the strict `lesson_summary` schema name and the shared prompt builder.

Every test double that implements `ContentProvider` must add the new method. Existing generation tests are updated for the required summary and the `v5` prompt version.

### 8. Additive migration, no backfill

The Prisma migration only adds nullable `summary JSONB`. There is no enum change and no data backfill. Deploy the migration before the application code that writes summaries. Existing lessons read as `null`, which the parser treats as absent.

Rollback is safe: reverting the application leaves the nullable column unused. Dropping the column is not required for rollback.

## Risks / Trade-offs

- **A summary failure can now fail an otherwise successful lesson** → The summary is a required first tab, so this is deliberate. The existing retry policy, generation job error, and teacher-visible failure state apply; the prompt is bounded and single-call.
- **Added token cost and latency** → One sampled call per generation attempt, recorded in the existing job usage and cost totals; no extra job or on-demand call.
- **AI summaries can omit nuance or overgeneralize** → The prompt requires source grounding and a concise overview, and output is length-validated. Summaries are orientation content, not assessment answers; no factual verifier exists in this change.
- **Long PDFs may lose important details in a sampled excerpt** → Even sampling across all pages preserves beginning-to-end coverage; the summary is explicitly an orientation, not a substitute for the PDF.
- **Existing component and e2e tests assert PDF first** → Update tab tests and the student e2e flow to assert Summary first for new lessons and PDF first for lessons without a summary.
- **Legacy lessons have no summary** → The Summary tab and class preview are omitted, and existing lessons gain a summary only when regenerated; this matches the chosen scope.
- **Class list can become visually dense** → Previews are capped and truncated; the full summary stays on the lesson page.

## Migration Plan

1. Add `summary Json?` to `Lesson` and create the Prisma migration.
2. Deploy the migration before deploying code that writes or reads summaries.
3. Deploy the generation, student-data, tab, class-list, message, and documentation changes.
4. Existing lessons remain `summary = null`; no backfill runs. A teacher retry or regeneration populates a summary.
5. Rollback: revert the application code. The nullable column can remain; no destructive step is required.
