# Add copy link button to invites

- Change: `add-invite-copy-link`
- Created: `2026-11-30`
- Implemented: `2026-11-30`
- Status: implemented

## Request

add a copy link button next to invites [Image 1]

## Clarifications

- The Copy link action must return the original invite URL for a pending invite, even after the page reloads.
- Invite tokens are stored encrypted with a key derived from `AUTH_SECRET`, while the existing hash remains the validation source.
- Copy is available only for pending invites. Used, revoked, and legacy invites without a recoverable token show no usable copy action.

## Implementation

- Completed: 2026-11-30
- Tasks: 9/9
- Verification: `npx tsc --noEmit`, `npm run lint`, `npm test` (301), `npm run test:integration` (193), `npx playwright test` (22), `npm run build`

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dd2e8dcdcffem5PFW5sP5K0qwi","sessionCost":0.61766541,"input":559671,"output":191131,"reasoning":158032,"at":"2026-11-30T19:27:21.732Z"},{"stage":"apply","session":"ses_dd2e8dcdcffem5PFW5sP5K0qwi","sessionCost":0.71021968,"input":586234,"output":205423,"reasoning":168221,"at":"2026-11-30T19:42:29.630Z"},{"stage":"archive","session":"ses_dd2e8dcdcffem5PFW5sP5K0qwi","sessionCost":0.72307417,"input":592305,"output":206690,"reasoning":169222,"at":"2026-11-30T19:53:30.884Z"}],"estimate":{"amount":0.45,"low":0.225,"high":0.675,"tasks":9,"perTaskCost":0.05,"basis":"default baseline ($0.05/task)","samples":2,"at":"2026-11-30T19:27:21.824Z"}} -->

Total (propose → apply → archive): **$0.7231**. Updated 2026-11-30T19:53:30.884Z.

Estimate: **$0.45** (range $0.23–$0.68) for 9 tasks.
Basis: default baseline ($0.05/task); 2 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.6177 | 559,671 / 191,131 / 158,032 | `ses_dd2e8dcdcffem5PFW5sP5K0qwi` |
| Apply | $0.0926 | 26,563 / 14,292 / 10,189 | `ses_dd2e8dcdcffem5PFW5sP5K0qwi` |
| Archive | $0.0129 | 6,071 / 1,267 / 1,001 | `ses_dd2e8dcdcffem5PFW5sP5K0qwi` |
| **Total** | **$0.7231** | 592,305 / 206,690 / 169,222 | |
