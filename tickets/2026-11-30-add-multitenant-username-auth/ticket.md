# Add multi-tenant username accounts

- Change: `add-multitenant-username-auth`
- Created: `2026-11-30`
- Status: proposed

## Request

make this a multinentant app, registration via username double password. not verification via e-mail, sms or anything else. automatically register and activate the user if he does not exists

## Clarifications

- One combined form with username, password, and password confirmation. A known username with the correct password logs in; an unknown username is registered, activated, and logged in immediately.
- The first account created after the upgrade inherits all pre-existing classes and lessons; later accounts start empty.
- Tenant boundary is one user account. No organizations, memberships, roles, invitations, or student accounts.

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dd2e8dcdcffem5PFW5sP5K0qwi","sessionCost":0.03223124,"input":67841,"output":13066,"reasoning":15592,"at":"2026-11-30T15:38:07.876Z"}],"estimate":{"amount":1.15,"low":0.575,"high":1.725,"tasks":23,"perTaskCost":0.05,"basis":"default baseline ($0.05/task)","samples":1,"at":"2026-11-30T15:38:09.512Z"}} -->

Total (propose → apply → archive): **$0.0322**. Updated 2026-11-30T15:38:09.512Z.

Estimate: **$1.15** (range $0.57–$1.73) for 23 tasks.
Basis: default baseline ($0.05/task); 1 historical apply sample.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0322 | 67,841 / 13,066 / 15,592 | `ses_dd2e8dcdcffem5PFW5sP5K0qwi` |
| **Total** | **$0.0322** | 67,841 / 13,066 / 15,592 | |
