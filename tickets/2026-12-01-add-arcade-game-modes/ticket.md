# Add arcade game modes: Speed Round, Survival, and Memory Match

- Change: `add-arcade-game-modes`
- Created: `2026-12-01`
- Status: implemented
- Implemented: `2026-12-01`

## Request

Lets go

Scope clarified during the proposal session: build Speed Round, Survival, and Memory Match game modes using existing lesson content, plus the shared game-session state needed to support multiple game kinds. Speed Round and Survival reuse the generated GAME question bank; Memory Match reuses the generated study cards.

## Implementation

- Completed: 2026-12-01
- Tasks: 22/22
- Verification: `npm test` (330 passed); `npm run test:integration` (204 passed); `npm run lint`; `npm run typecheck`; `npm run build`; `npx playwright test e2e/arcade-games.spec.ts`; `npx playwright test e2e/student.spec.ts` (4 passed). Migration verified against a fresh PostgreSQL database.

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dcf21a46fffek67mHb1r1O53PU","sessionCost":0.06926181,"input":102463,"output":23785,"reasoning":41322,"at":"2026-12-01T09:27:41.418Z"},{"stage":"apply","session":"ses_dcf21a46fffek67mHb1r1O53PU","sessionCost":0.31741434,"input":213878,"output":97254,"reasoning":92614,"at":"2026-12-01T15:14:29.824Z"},{"stage":"archive","session":"ses_dcf21a46fffek67mHb1r1O53PU","sessionCost":0.34517615,"input":239599,"output":101340,"reasoning":96834,"at":"2026-12-01T16:00:30.499Z"}],"estimate":{"amount":0.19413634,"low":0.09706817,"high":0.29120451,"tasks":22,"perTaskCost":0.00882438,"basis":"median historical apply cost per task","samples":4,"at":"2026-12-01T09:27:44.124Z"}} -->

Total (propose → apply → archive): **$0.3452**. Updated 2026-12-01T16:00:30.500Z.

Estimate: **$0.19** (range $0.10–$0.29) for 22 tasks.
Basis: median historical apply cost per task; 4 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0693 | 102,463 / 23,785 / 41,322 | `ses_dcf21a46fffek67mHb1r1O53PU` |
| Apply | $0.2482 | 111,415 / 73,469 / 51,292 | `ses_dcf21a46fffek67mHb1r1O53PU` |
| Archive | $0.0278 | 25,721 / 4,086 / 4,220 | `ses_dcf21a46fffek67mHb1r1O53PU` |
| **Total** | **$0.3452** | 239,599 / 101,340 / 96,834 | |
