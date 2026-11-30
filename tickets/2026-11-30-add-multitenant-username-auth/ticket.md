# Add multi-tenant username accounts

- Change: `add-multitenant-username-auth`
- Created: `2026-11-30`
- Implemented: `2026-11-30`
- Status: implemented

## Request

make this a multinentant app, registration via username double password. not verification via e-mail, sms or anything else. automatically register and activate the user if he does not exists

## Clarifications

- One combined form with username, password, and password confirmation. A known username with the correct password logs in; an unknown username is registered, activated, and logged in immediately.
- The first account created after the upgrade inherits all pre-existing classes and lessons; later accounts start empty.
- Tenant boundary is one user account. No organizations, memberships, roles, or student accounts. The first account is the super admin and can manage accounts and single-use registration invites.

## Implementation

- Completed: 2026-11-30
- Tasks: 33/33
- Verification: `npx tsc --noEmit`, `npm run lint`, `npm test` (292), `npm run test:integration` (192), `npx playwright test` (22), `npm run build`

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dd2e8dcdcffem5PFW5sP5K0qwi","sessionCost":0.03223124,"input":67841,"output":13066,"reasoning":15592,"at":"2026-11-30T15:38:07.876Z"},{"stage":"apply","session":"ses_dd2e8dcdcffem5PFW5sP5K0qwi","sessionCost":0.56569971,"input":531365,"output":183128,"reasoning":151334,"at":"2026-11-30T18:44:36.493Z"}],"estimate":{"amount":1.65,"low":0.825,"high":2.475,"tasks":33,"perTaskCost":0.05,"basis":"default baseline ($0.05/task)","samples":1,"at":"2026-11-30T16:27:08.450Z"}} -->

Total (propose → apply → archive): **$0.5657**. Updated 2026-11-30T18:44:36.494Z.

Estimate: **$1.65** (range $0.82–$2.48) for 33 tasks.
Basis: default baseline ($0.05/task); 1 historical apply sample.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0322 | 67,841 / 13,066 / 15,592 | `ses_dd2e8dcdcffem5PFW5sP5K0qwi` |
| Apply | $0.5335 | 463,524 / 170,062 / 135,742 | `ses_dd2e8dcdcffem5PFW5sP5K0qwi` |
| **Total** | **$0.5657** | 531,365 / 183,128 / 151,334 | |
