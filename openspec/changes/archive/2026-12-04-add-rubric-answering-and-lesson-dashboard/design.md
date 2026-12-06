# Design

## Context

The fixed self-assessment already exists as a shared model and API. `SelfAssessmentForm` handles fetching, rating, submitting, and showing a stored response for one completed attempt. The Rubric tab currently renders `FixedRubric`, which only lists the ten statements and never asks for an attempt.

`loadLessonForStudent` already scopes attempts to the current student and loads the latest completed questionnaire attempt for the quiz result. It does not load the latest attempt across game modes. The admin lesson detail page already loads the lesson, cards, questions, and resources, and links to the full results page.

See `proposal.md` for motivation and the delta specs for required behavior.

## Goals / Non-Goals

**Goals:**

- Make the Rubric tab an answering surface without duplicating self-assessment submission logic.
- Select the latest completed attempt server-side and keep it scoped to the current student and lesson.
- Add a lightweight, teacher-facing dashboard summary directly on the lesson detail page.
- Keep the existing result-screen self-assessment, full results page, scoring, exports, and data model unchanged.

**Non-Goals:**

- Changing the fixed ten statements, rating scale, or bilingual content.
- Changing the attempt-scoped self-assessment data model or adding standalone lesson-level responses.
- Replacing or redesigning the full lesson results page.
- Adding a student-facing results dashboard.

## Decisions

### Reuse the existing self-assessment form in an embedded mode

`SelfAssessmentForm` already owns the complete interaction: lookup, rating state, validation, submit, stored-response confirmation, and error states. The Rubric tab will reuse it rather than implementing a second submission path.

`FixedRubric` will accept `token`, `lessonId`, and an optional `attemptId`. When an attempt exists, it renders the rubric header and scale, then `SelfAssessmentForm` in an embedded mode that suppresses its own duplicate title, optional badge, and skip action. When no attempt exists, it keeps the current read-only statement list and shows a prompt to finish a quiz or game.

Alternative considered: add star controls directly to `FixedRubric`. Rejected because it would duplicate lookup, validation, submit, confirmation, and error handling already covered by `SelfAssessmentForm` tests.

### Select the latest completed attempt in the student lesson read model

`loadLessonForStudent` will add a second, narrowly scoped query for the latest completed attempt whose mode is questionnaire or game, ordered by `completedAt` descending and filtered by `normalizedStudentName`. The existing questionnaire-only attempt query stays unchanged so quiz result behavior is not affected.

The read model will expose:

```ts
rubricAttempt: {
  attemptId: string;
  mode: "QUESTIONNAIRE" | "GAME";
  gameKind: GameKind | null;
  completedAt: string;
} | null;
```

The Rubric tab passes `rubricAttempt.attemptId` to the form. The API remains the enforcement point for ownership, completion, lesson scope, rating validity, and one response per attempt, so a tampered attempt identifier cannot read or write another student's data.

Alternative considered: fetch all completed attempts and select in the client. Rejected because it sends more data to the browser and weakens the student scope guarantee.

### Derive the lesson dashboard summary with a dedicated lightweight query

The admin lesson detail page needs headline numbers only. Calling `getLessonResults` would also load every answer and question translation, which is unnecessary. A new `getLessonDashboardSummary(ownerId, lessonId)` read model will load completed attempts with only the fields needed for the summary and compute:

- completed attempt count, including practice attempts
- unique student count
- graded average percentage
- pass rate over graded attempts
- practice attempt count
- self-assessment submitted, eligible, and participation figures

Graded figures exclude Memory Match practice attempts, matching the full results page. Attempt and unique-student counts include all completed attempts. The summary is owner-scoped by the same lesson/class ownership filter used elsewhere.

Alternative considered: reuse `getLessonResults` and pick fields in the page. Rejected because of the additional answer and translation load on a page that is opened often.

### Present the dashboard as a distinct admin card with an empty state

A small `LessonDashboard` component renders the summary card and the link to the full results page. The lesson page passes the summary in as props, keeping the component unit-testable. When there are no completed attempts, only the empty-state message and link render, not zero-valued statistics.

### Keep copy in the existing message catalogs

New Rubric tab no-attempt states and dashboard labels go under `student.selfAssessment` and `results` in both `messages/en.json` and `messages/el.json`. No new translation namespace is introduced.

## Risks / Trade-offs

- **Embedded form duplication** → The embedded mode hides the form title and optional badge in the Rubric tab, so statements appear once and the tab header provides context.
- **Latest-attempt choice can surprise a student who completed several activities** → The tab states which activity the rating applies to and shows the stored response for that attempt; a newer completed attempt naturally becomes the next rating target.
- **Dashboard summary logic could drift from the full results page** → Keep the same practice exclusion and ownership rules, and cover the summary with integration tests alongside existing results tests.
- **Extra query on student lesson load** → The new query is indexed by lesson and completed time and selects only a few scalar fields; it runs only for the lesson page.
- **No schema change to roll back** → Deployment is code-only; reverting the change restores the previous read-only tab and removes the embedded card without touching stored data.

## Migration Plan

1. Deploy the updated application code.
2. Verify the Rubric tab with an existing completed attempt and with no completed attempt.
3. Verify the lesson dashboard summary on a lesson with attempts and on an empty lesson.
4. Roll back by reverting the code; self-assessment rows and attempts remain valid because the data model is unchanged.

## Open Questions

None.
