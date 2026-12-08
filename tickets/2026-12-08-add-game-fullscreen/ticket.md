# Add a fullscreen button for game play

- Change: `add-game-fullscreen`
- Created: `2026-12-08`
- Status: implemented
- Implemented: `2026-12-08`

## Request

when playin the games can we have a full screen button ?

## Implementation

- Completed: 2026-12-08
- Tasks: 10/10
- Verification: `npx vitest run tests/arcade-games.test.tsx` (18 passed); `npm test` (370 passed); `npx playwright test e2e/arcade-games.spec.ts` (1 passed); `npm run lint`; `npm run typecheck`; `npm run build`.

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dabf81c66ffel50kLusZDV2noI","sessionCost":0.01352726,"input":36667,"output":5773,"reasoning":3118,"at":"2026-12-08T05:03:47.109Z"},{"stage":"apply","session":"ses_dabf81c66ffel50kLusZDV2noI","sessionCost":0.03840528,"input":65092,"output":15345,"reasoning":11546,"at":"2026-12-08T06:07:08.346Z"},{"stage":"archive","session":"ses_dabf81c66ffel50kLusZDV2noI","sessionCost":0.04634716,"input":76115,"output":17672,"reasoning":14037,"at":"2026-12-08T06:09:37.618Z"}],"estimate":{"amount":0.1,"low":0.05,"high":0.15,"tasks":10,"perTaskCost":0.0072545,"basis":"median historical apply cost per task","samples":8,"at":"2026-12-08T05:03:47.207Z"}} -->

Total (propose → apply → archive): **$0.0463**. Updated 2026-12-08T06:09:37.620Z.

Estimate: **$0.10** (range $0.05–$0.15) for 10 tasks.
Basis: median historical apply cost per task; 8 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0135 | 36,667 / 5,773 / 3,118 | `ses_dabf81c66ffel50kLusZDV2noI` |
| Apply | $0.0249 | 28,425 / 9,572 / 8,428 | `ses_dabf81c66ffel50kLusZDV2noI` |
| Archive | $0.0079 | 11,023 / 2,327 / 2,491 | `ses_dabf81c66ffel50kLusZDV2noI` |
| **Total** | **$0.0463** | 76,115 / 17,672 / 14,037 | |
