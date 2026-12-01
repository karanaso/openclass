# Design

## Context

See `proposal.md` for motivation and `specs/` for the behavior contract. The current rubric is a per-lesson JSON value (`Lesson.rubric` plus `Lesson.rubricEdited`) produced by the generation pipeline, normalized by `src/lib/rubric.ts`, edited through an admin API/editor, and rendered to students from `StudentLessonData.rubric`. The lesson results page already aggregates completed attempts and game kinds in `src/server/services/results.ts`.

Quiz results are rendered by `src/components/student/questionnaire.tsx`; game results are rendered separately by `millionaire-game.tsx`, `speed-round.tsx`, `survival-game.tsx`, and `memory-match.tsx`. Each result state already carries an `attemptId`. All interface copy lives in `messages/en.json` and `messages/el.json`.

The working tree also contains uncommitted arcade-game work. This change builds on that code and must not discard it.

## Goals / Non-Goals

**Goals:**

- Define one fixed, bilingual, ten-statement rubric and render it in the Rubric tab.
- Capture an optional 1–5 star response per completed quiz/game attempt without changing scores or attempts.
- Give teachers aggregate self-assessment statistics on the lesson results page.
- Remove the AI rubric generation, editing, storage, and presentation stack cleanly.
- Keep all new copy in Greek and English and cover the behavior with unit, integration, component, and E2E tests.

**Non-Goals:**

- Per-student self-assessment detail, comments, or free-text responses.
- Editing, reordering, adding, or removing fixed statements from the interface.
- Class-level self-assessment aggregation; this change adds it to the lesson results page only.
- Migrating existing generated rubric data.
- Changing quiz/game scoring, attempt lifecycle, game session state, or result-screen information hierarchy beyond adding the optional card.

## Decisions

### 1. Define the fixed rubric in one shared module and keep copy in locale messages

Add `src/lib/self-assessment.ts` with section IDs, item IDs, item order, rating bounds (1–5), a Zod submission schema, and a parser for stored ratings. The module contains no visible text. All statements, section headings, scale labels, and UI strings live in `messages/en.json` and `messages/el.json`.

The fixed content is:

| ID | Section | English | Greek |
| --- | --- | --- | --- |
| `learningTask` | Learning self-assessment | I understood what this activity asked me to do. | Κατάλαβα τι μου ζητούσε αυτή η δραστηριότητα. |
| `learningContent` | Learning self-assessment | I knew the lesson content needed for this activity. | Ήξερα το περιεχόμενο του μαθήματος που χρειαζόταν για αυτή τη δραστηριότητα. |
| `learningFocus` | Learning self-assessment | I stayed focused during the activity. | Έμεινα συγκεντρωμένος/η κατά τη διάρκεια της δραστηριότητας. |
| `learningPerseverance` | Learning self-assessment | I kept trying when a question was difficult. | Συνέχισα να προσπαθώ όταν μια ερώτηση ήταν δύσκολη. |
| `learningExplain` | Learning self-assessment | I can explain my answers and choices. | Μπορώ να εξηγήσω τις απαντήσεις και τις επιλογές μου. |
| `experienceInstructions` | Activity experience | The instructions were clear. | Οι οδηγίες ήταν σαφείς. |
| `experienceDifficulty` | Activity experience | The difficulty was right for me. | Η δυσκολία ήταν κατάλληλη για μένα. |
| `experienceLearning` | Activity experience | The activity helped me learn. | Η δραστηριότητα με βοήθησε να μάθω. |
| `experienceEnjoyment` | Activity experience | I enjoyed this activity. | Μου άρεσε αυτή η δραστηριότητα. |
| `experienceAgain` | Activity experience | I would do this activity again. | Θα έκανα ξανά αυτή τη δραστηριότητα. |

The five rating labels are: 1 Strongly disagree / Διαφωνώ απόλυτα, 2 Disagree / Διαφωνώ, 3 Neither agree nor disagree / Ούτε συμφωνώ ούτε διαφωνώ, 4 Agree / Συμφωνώ, 5 Strongly agree / Συμφωνώ απόλυτα.

**Why:** one source of truth for IDs and order, while `next-intl` remains the only source of visible text. **Alternative rejected:** storing bilingual strings in the module; it would bypass the project's localization resource pattern and the message-parity tests.

### 2. Store responses in a `SelfAssessment` model keyed by attempt

Add a Prisma model:

```prisma
model SelfAssessment {
  id        String   @id @default(cuid())
  attemptId String   @unique
  lessonId  String
  locale    String
  ratings   Json
  createdAt DateTime @default(now())

  attempt Attempt @relation(fields: [attemptId], references: [id], onDelete: Cascade)
  lesson  Lesson  @relation(fields: [lessonId], references: [id], onDelete: Cascade)

  @@index([lessonId, createdAt])
}
```

Add the inverse relations to `Attempt` and `Lesson`. Do not duplicate the student name or school; they remain on the attempt. `ratings` is a JSON object keyed by the ten item IDs.

**Why:** the attempt already owns the student, mode, game kind, completion time, and cascade-delete behavior. A unique `attemptId` enforces one response per attempt, and deriving identity from the attempt avoids duplicated personal data. **Alternative rejected:** putting ratings inside `Attempt.state`; that mixes self-assessment with game/quiz state and makes aggregation and deletion harder. **Alternative rejected:** one response per lesson and normalized student; retakes would overwrite or lose earlier reflections.

### 3. Make submission create-only and idempotent

Add `POST /api/s/[token]/lessons/[lessonId]/self-assessment` with `{ attemptId, ratings }` and `GET` on the same path with `?attemptId=`. The service:

1. Loads the attempt by ID and `lessonId`.
2. Requires the attempt to belong to the current normalized student name.
3. Requires `completedAt` to be set and the mode to be `QUESTIONNAIRE` or `GAME`.
4. Validates all ten ratings as integers from 1 to 5.
5. Returns an existing response unchanged if one exists; otherwise creates it.
6. Treats a unique-constraint collision from a concurrent retry as success and returns the stored response.

Reads return only the current student's response. Missing, foreign, or cross-lesson attempts are reported as not found so the API does not reveal another student's attempt.

**Why:** optional self-assessment plus network retries should be safe, and a second submit must not silently change statistics. **Alternative rejected:** `PUT`/overwrite semantics; the approved behavior is one submission per completed attempt.

### 4. Use one shared optional result-screen component

Add `src/components/student/self-assessment-form.tsx`. It receives `token`, `lessonId`, and `attemptId`, fetches the existing response on mount, and renders:

- Loading state while the lookup runs.
- The two sections and ten statements with five star buttons each when no response exists.
- Submit and skip actions. Submit is unavailable until all ten statements have a rating.
- A confirmation with read-only stored ratings when a response exists or the POST succeeds.
- A non-blocking error state if lookup or submission fails; the result remains usable.

Insert the component after the primary result summary and before review lists in:

- `questionnaire.tsx` (questionnaire result).
- `millionaire-game.tsx`, `speed-round.tsx`, `survival-game.tsx`, and `memory-match.tsx` (game result states only).

**Why:** five result screens need identical behavior, and each already has `attemptId`. A shared component avoids changing five server result payloads or game-state types. **Alternative rejected:** embedding the self-assessment in quiz/game result payloads; it couples optional reflection to scoring responses and requires broader server changes.

### 5. Replace the Rubric tab with fixed content and tie its availability to quiz/game content

Replace `LessonRubric` with a read-only fixed-rubric component. Remove `rubric` from `StudentLessonData` and `loadLessonForStudent`. In `LessonTabs`, compute `available.rubric = available.quiz || available.game` and keep the tab last.

The tab explains that the rubric is a self-check and that ratings happen after a quiz or game. No rating form lives in the tab; it remains informational and read-only.

**Why:** a fixed rubric is relevant only when the lesson offers something to self-assess, and this preserves the existing "show only content-bearing tabs" rule. **Alternative rejected:** always showing the tab; it would appear for PDF-only lessons with no activity.

### 6. Compute teacher statistics inside the existing lesson results service

Extend `LessonResults` with a `selfAssessment` object and compute it in `getLessonResults`:

- `eligibleAttempts`: completed questionnaire and game attempts.
- `submitted`: attempts with a valid self-assessment row.
- `participation`: rounded percentage, or `null` when there are no eligible attempts.
- `items`: for each fixed statement, response count, average rounded to one decimal, and a five-element distribution for ratings 1–5.
- `byActivity`: overall, questionnaire, game, and each game kind with at least one response; each has a response count and the mean of all ratings in that activity.

Invalid stored JSON is skipped rather than failing the dashboard. Add a server-rendered `src/components/admin/self-assessment-results.tsx` section to the lesson results page, after the score/student summary and before the attempt table. It shows participation, the two statement groups with averages and distribution bars, and the activity breakdown. When there are no responses it shows an empty state.

**Why:** the results service is already authorized for the owning teacher, and the page already loads all completed attempts, so no new admin route or page is needed. **Alternative rejected:** a separate self-assessment dashboard; it fragments the teacher workflow and duplicates ownership checks.

### 7. Remove the AI rubric stack and drop its columns

Remove:

- `src/lib/rubric.ts`, `src/server/services/rubric.ts`, the admin rubric route, `lesson-rubric-editor.tsx`, and `lesson-rubric.tsx`.
- `ContentProvider.rubric`, `RubricInput`, the rubric prompt/schema/normalization, the orchestrator rubric call, the mock and OpenAI implementations, and the publication write.
- `Lesson.rubric` and `Lesson.rubricEdited` from the Prisma schema.
- Rubric-specific messages, tests, E2E flow, and documentation.

Keep `retire_capabilities: true` in the change metadata so archiving removes the emptied `lesson-rubric` capability spec.

**Why:** the user chose removal over coexistence, and leaving dead generation or columns would keep producing confusion and obsolete tests. **Alternative rejected:** hiding the generated rubric while keeping the pipeline; it would still spend model calls and require editor maintenance.

### 8. Keep errors and privacy aligned with existing student/auth patterns

Reuse `requireStudentContext`, `assertLessonInShare`, and attempt-ownership checks. Invalid submission payloads return 422; missing or foreign attempts return 404; unauthenticated or expired sessions follow the existing student-session errors. Teacher statistics are aggregate only and never include names, schools, attempt IDs, or per-student ratings. The CSV export remains unchanged.

**Why:** consistency with the current student and results APIs, and the self-assessment is optional reflection rather than an assessed record.

### 9. Migration and rollout

Create a Prisma migration that:

1. Creates `SelfAssessment` with its unique `attemptId`, indexes, and cascading foreign keys.
2. Drops `Lesson.rubric` and `Lesson.rubricEdited`.

Generate the client and run the migration against a fresh PostgreSQL database in integration tests. The drop is destructive: old rubric content is not migrated. Take a database backup before deploying if that content must be retained outside the product.

## Risks / Trade-offs

- **Old rubric content is permanently dropped** → Back up before deployment and state the loss in release notes. No code path depends on the old data after the migration.
- **Ten statements are longer than the original 4–5** → The user explicitly chose both five-statement sets. Group into two sections, keep the card collapsible/skippable, and verify the mobile layout.
- **Optional self-assessment may have low participation** → Show participation prominently so teachers can judge coverage; do not force submission.
- **One response per attempt prevents correction** → Accept this to keep statistics stable. If editing is needed later, it should be an explicit product change with an update timestamp and audit behavior.
- **The result-screen lookup is an extra request** → Keep it non-blocking; lookup or submission failures must not hide the result. The existing quiz/game result state remains authoritative.
- **Removing rubric generation touches many generation tests and archived references** → Remove or rewrite rubric-specific tests in the same change and verify the generation suite still covers cards, questionnaire, game, and topics.
- **The uncommitted arcade work could conflict with edits to the result components** → Apply this change after the arcade work is committed or otherwise stabilized, and keep edits limited to adding the self-assessment component.
- **Archiving removes the `lesson-rubric` main spec** → The change metadata declares `retire_capabilities: true`; verify after archive that the old spec file is gone and the new `self-assessment-rubric` spec is present.

## Open Questions

None. The statement count, placement, response scale, legacy-rubric removal, and dashboard location were resolved during planning.
