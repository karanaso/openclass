# Remember each student's school and name in localStorage

- Change: `remember-student-identity`
- Created: `2026-12-04`
- Status: implemented
- Implemented: `2026-12-04`

## Request

If a user enters once the school name and his name keep it in local storage and always display it so he doesnt type it every time.

## Implementation

- Completed: 2026-12-04
- Tasks: 11/11
- Verification: `npm test` (363 tests), `npm run test:integration` (211 tests), `npm run typecheck`, `npm run lint`, `npx playwright test e2e/student.spec.ts` (5 tests)

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dbf12341fffefc1xSzs7qb5Fbf","sessionCost":0.02737746,"input":53974,"output":9304,"reasoning":15526,"at":"2026-12-04T12:04:34.601Z"},{"stage":"apply","session":"ses_dbf12341fffefc1xSzs7qb5Fbf","sessionCost":0.08320023,"input":182745,"output":25325,"reasoning":27755,"at":"2026-12-04T12:58:29.672Z"},{"stage":"archive","session":"ses_dbf12341fffefc1xSzs7qb5Fbf","sessionCost":0.09435023,"input":199251,"output":28477,"reasoning":30336,"at":"2026-12-04T13:00:02.719Z"}],"estimate":{"amount":0.1,"low":0.05,"high":0.15,"tasks":11,"perTaskCost":0.00882438,"basis":"median historical apply cost per task","samples":6,"at":"2026-12-04T12:04:36.802Z"}} -->

Total (propose → apply → archive): **$0.0944**. Updated 2026-12-04T13:00:02.720Z.

Estimate: **$0.10** (range $0.05–$0.15) for 11 tasks.
Basis: median historical apply cost per task; 6 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0274 | 53,974 / 9,304 / 15,526 | `ses_dbf12341fffefc1xSzs7qb5Fbf` |
| Apply | $0.0558 | 128,771 / 16,021 / 12,229 | `ses_dbf12341fffefc1xSzs7qb5Fbf` |
| Archive | $0.0112 | 16,506 / 3,152 / 2,581 | `ses_dbf12341fffefc1xSzs7qb5Fbf` |
| **Total** | **$0.0944** | 199,251 / 28,477 / 30,336 | |
