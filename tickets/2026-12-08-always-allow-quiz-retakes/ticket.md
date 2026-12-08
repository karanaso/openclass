# Always allow students to retake the quiz

- Change: `always-allow-quiz-retakes`
- Created: `2026-12-08`
- Status: implemented
- Implemented: `2026-12-08`

## Request

A student may retake his assessment test/quiz

## Clarifications

- Quiz retakes are always allowed, for every lesson, with no teacher toggle or per-lesson flag.
- A student may retake the quiz an unlimited number of times while the lesson is available.
- Every submitted attempt is preserved and continues to count in teacher results and class statistics.
- Reopening a completed quiz shows the latest result with a Retake button instead of starting a new attempt automatically.
- Games are unchanged; this change applies only to the questionnaire quiz.

## Implementation

- Completed: `2026-12-08`
- Tasks: 9/9
- Verification: `npm run lint`; `npm run typecheck`; `npm test` (364 passed); `npm run test:integration` (211 passed); `npx playwright test e2e/student.spec.ts e2e/self-assessment-rubric.spec.ts` (6 passed).

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dbec00124ffe0mFpTPTT20Vv37","sessionCost":0.12496961,"input":169064,"output":38419,"reasoning":24214,"at":"2026-12-08T05:11:56.923Z"},{"stage":"apply","session":"ses_dbec00124ffe0mFpTPTT20Vv37","sessionCost":0.20045644,"input":210103,"output":51807,"reasoning":30649,"at":"2026-12-08T05:32:02.394Z"},{"stage":"archive","session":"ses_dbec00124ffe0mFpTPTT20Vv37","sessionCost":0.21456182,"input":218875,"output":54273,"reasoning":31346,"at":"2026-12-08T05:38:19.282Z"}],"estimate":{"amount":0.1,"low":0.05,"high":0.15,"tasks":9,"perTaskCost":0.0072545,"basis":"median historical apply cost per task","samples":8,"at":"2026-12-08T05:12:10.632Z"}} -->

Total (propose → apply → archive): **$0.2146**. Updated 2026-12-08T05:38:19.283Z.

Estimate: **$0.10** (range $0.05–$0.15) for 9 tasks.
Basis: median historical apply cost per task; 8 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.1250 | 169,064 / 38,419 / 24,214 | `ses_dbec00124ffe0mFpTPTT20Vv37` |
| Apply | $0.0755 | 41,039 / 13,388 / 6,435 | `ses_dbec00124ffe0mFpTPTT20Vv37` |
| Archive | $0.0141 | 8,772 / 2,466 / 697 | `ses_dbec00124ffe0mFpTPTT20Vv37` |
| **Total** | **$0.2146** | 218,875 / 54,273 / 31,346 | |
