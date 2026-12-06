# Let students answer the rubric and show a dashboard per lesson

- Change: `add-rubric-answering-and-lesson-dashboard`
- Created: `2026-12-04`
- Status: implemented
- Implemented: `2026-12-04`

## Request

students should be able to fill/answer the rubric. a dashboard also should be visible for each lesson.

## Clarifications

- The Rubric tab becomes answerable using the student's most recent completed quiz or game attempt for that lesson. If the student has no completed attempt yet, the tab shows the fixed rubric read-only with a prompt to finish a quiz or game first.
- The per-lesson dashboard is teacher-facing and embedded on the admin lesson detail page, summarizing the lesson's results and linking to the existing full results page.

## Implementation

- Completed: `2026-12-04`
- Tasks: 15/15
- Verification: `npm run lint`; `npm run typecheck`; `npm test` (392 passed); `npm run test:integration` (217 passed); `npx playwright test e2e/self-assessment-rubric.spec.ts e2e/student.spec.ts` (6 passed).

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dbec00124ffe0mFpTPTT20Vv37","sessionCost":0.02094301,"input":58806,"output":7414,"reasoning":6186,"at":"2026-12-04T13:35:55.019Z"},{"stage":"apply","session":"ses_dbec00124ffe0mFpTPTT20Vv37","sessionCost":0.08595534,"input":127318,"output":29059,"reasoning":17404,"at":"2026-12-04T14:13:13.553Z"},{"stage":"archive","session":"ses_dbec00124ffe0mFpTPTT20Vv37","sessionCost":0.09772117,"input":140110,"output":32512,"reasoning":18924,"at":"2026-12-04T14:16:36.414Z"}],"estimate":{"amount":0.10881749,"low":0.05440875,"high":0.16322624,"tasks":15,"perTaskCost":0.0072545,"basis":"median historical apply cost per task","samples":8,"at":"2026-12-04T13:35:54.845Z"}} -->

Total (propose → apply → archive): **$0.0977**. Updated 2026-12-04T14:16:36.415Z.

Estimate: **$0.11** (range $0.05–$0.16) for 15 tasks.
Basis: median historical apply cost per task; 8 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0209 | 58,806 / 7,414 / 6,186 | `ses_dbec00124ffe0mFpTPTT20Vv37` |
| Apply | $0.0650 | 68,512 / 21,645 / 11,218 | `ses_dbec00124ffe0mFpTPTT20Vv37` |
| Archive | $0.0118 | 12,792 / 3,453 / 1,520 | `ses_dbec00124ffe0mFpTPTT20Vv37` |
| **Total** | **$0.0977** | 140,110 / 32,512 / 18,924 | |
