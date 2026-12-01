# Add a fixed bilingual self-assessment rubric for quizzes and games

- Change: `add-fixed-quiz-game-rubric`
- Created: `2026-12-01`
- Status: implemented
- Implemented: `2026-12-01`

## Request

I would like to create a fixed rubric to be attached to the each quiz/game both in english/greek. It should be 4-5 simple questions

## Scope clarifications

- The rubric is a student self-assessment shown after a quiz or game. It does not change scores, pass status, or attempts.
- The final rubric has 10 star-rated statements: 5 learning self-assessment statements and 5 activity-experience statements. This supersedes the original 4–5 question count because the user chose both proposed sets.
- Every statement is rated from 1 to 5 stars.
- Rubric content is bilingual (Greek and English) and follows the student's selected locale.
- The self-assessment is optional and appears on the quiz result and every game mode result screen. It is submitted at most once per completed attempt.
- The fixed rubric replaces the existing AI-generated per-lesson rubric entirely. Rubric generation, the teacher rubric editor and API, and stored per-lesson rubric data are removed.
- The student Rubric tab remains, but shows the fixed rubric instead of generated criteria and levels.
- Teachers review self-assessment statistics on the existing lesson results page: participation, average rating per statement, rating distribution, and a quiz-versus-game breakdown.

## Implementation

- Completed: `2026-12-01`
- Tasks: 36/36
- Verification: `npm run lint`; `npm run typecheck`; `npm test` (328 passed); `npm run test:integration` (207 passed on a fresh PostgreSQL database); `npm run build`; `npx playwright test e2e/self-assessment-rubric.spec.ts e2e/student.spec.ts e2e/arcade-games.spec.ts` (6 passed). Migration verified: `SelfAssessment` exists and `Lesson.rubric`/`Lesson.rubricEdited` are dropped.

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dcd30fa4dffeL8Dvk4kKiPXW2R","sessionCost":0.06275032,"input":103931,"output":17827,"reasoning":34209,"at":"2026-12-01T18:25:00.944Z"},{"stage":"apply","session":"ses_dcd30fa4dffeL8Dvk4kKiPXW2R","sessionCost":0.31993606,"input":238997,"output":84377,"reasoning":67121,"at":"2026-12-01T18:52:51.724Z"},{"stage":"archive","session":"ses_dcd30fa4dffeL8Dvk4kKiPXW2R","sessionCost":0.35165242,"input":266092,"output":91016,"reasoning":70421,"at":"2026-12-01T19:35:01.477Z"}],"estimate":{"amount":0.37021708,"low":0.18510854,"high":0.55532562,"tasks":36,"perTaskCost":0.01028381,"basis":"median historical apply cost per task","samples":5,"at":"2026-12-01T18:25:02.853Z"}} -->

Total (propose → apply → archive): **$0.3517**. Updated 2026-12-01T19:35:01.478Z.

Estimate: **$0.37** (range $0.19–$0.56) for 36 tasks.
Basis: median historical apply cost per task; 5 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0628 | 103,931 / 17,827 / 34,209 | `ses_dcd30fa4dffeL8Dvk4kKiPXW2R` |
| Apply | $0.2572 | 135,066 / 66,550 / 32,912 | `ses_dcd30fa4dffeL8Dvk4kKiPXW2R` |
| Archive | $0.0317 | 27,095 / 6,639 / 3,300 | `ses_dcd30fa4dffeL8Dvk4kKiPXW2R` |
| **Total** | **$0.3517** | 266,092 / 91,016 / 70,421 | |
