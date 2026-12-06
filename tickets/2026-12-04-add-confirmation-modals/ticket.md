# Add confirmation modals for severe actions

- Change: `add-confirmation-modals`
- Created: `2026-12-04`
- Status: implemented
- Implemented: `2026-12-04`

## Request

before taking severe actions display confirmation modal. before deleting a class, a student or recreating a lesson display a modal. also please make your own suggestions

## Implementation

- Completed: 2026-12-04
- Tasks: 17/17
- Verification: `npm run lint`, `npm run typecheck`, `npm test` (387 tests), `npx playwright test e2e/classes.spec.ts e2e/lesson-access-codes.spec.ts e2e/account-administration.spec.ts` (3 passed), and `npx vitest run tests/questionnaire.test.tsx`

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dbec1bd1affeddhw3BzNkfwhyd","sessionCost":0.02699091,"input":58213,"output":12507,"reasoning":7979,"at":"2026-12-04T13:31:57.736Z"},{"stage":"apply","session":"ses_dbec1bd1affeddhw3BzNkfwhyd","sessionCost":0.0914866,"input":110698,"output":45016,"reasoning":19087,"at":"2026-12-04T13:45:51.559Z"},{"stage":"archive","session":"ses_dbec1bd1affeddhw3BzNkfwhyd","sessionCost":0.11462222,"input":127100,"output":54364,"reasoning":21211,"at":"2026-12-04T13:52:03.685Z"}],"estimate":{"amount":0.12332649,"low":0.06166325,"high":0.18498974,"tasks":17,"perTaskCost":0.0072545,"basis":"median historical apply cost per task","samples":8,"at":"2026-12-04T13:31:59.675Z"}} -->

Total (propose → apply → archive): **$0.1146**. Updated 2026-12-04T13:52:03.685Z.

Estimate: **$0.12** (range $0.06–$0.18) for 17 tasks.
Basis: median historical apply cost per task; 8 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0270 | 58,213 / 12,507 / 7,979 | `ses_dbec1bd1affeddhw3BzNkfwhyd` |
| Apply | $0.0645 | 52,485 / 32,509 / 11,108 | `ses_dbec1bd1affeddhw3BzNkfwhyd` |
| Archive | $0.0231 | 16,402 / 9,348 / 2,124 | `ses_dbec1bd1affeddhw3BzNkfwhyd` |
| **Total** | **$0.1146** | 127,100 / 54,364 / 21,211 | |
