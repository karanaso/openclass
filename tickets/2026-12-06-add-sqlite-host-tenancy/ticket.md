# Add SQLite support and host-based tenant databases

- Change: `add-sqlite-host-tenancy`
- Created: `2026-12-06`
- Status: proposed

## Request

add the ability via .env to have the app running on sqlite. also multimple domain prefixes, point to different sqlite database. e.g. app1.localhost points to db app1, app2.localhost points to db app2 etc.

## Clarifications

- SQLite is an opt-in deployment option for both local development and production; PostgreSQL remains the default and existing deployments keep working.
- Tenant databases are derived from the request host using an automatic subdomain convention. For example, `app1.localhost` uses `app1.db` and `app2.localhost` uses `app2.db`.
- A host without a subdomain prefix uses the default `main.db`.
- Each domain is a fully isolated tenant: separate database, separate accounts, separate uploaded media, and separately processed worker jobs.

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_db4ec5e38ffemyeDi68c3cDoqn","sessionCost":0.03295483,"input":52107,"output":14539,"reasoning":18998,"at":"2026-12-06T11:23:40.506Z"},{"stage":"apply","session":"ses_db4ec5e38ffemyeDi68c3cDoqn","sessionCost":0.17462394,"input":133362,"output":65350,"reasoning":60263,"at":"2026-12-06T18:37:35.152Z"}],"estimate":{"amount":0.21063091,"low":0.10531546,"high":0.31594637,"tasks":31,"perTaskCost":0.00679455,"basis":"median historical apply cost per task","samples":10,"at":"2026-12-06T11:23:42.076Z"}} -->

Total (propose → apply → archive): **$0.1746**. Updated 2026-12-06T18:37:35.153Z.

Estimate: **$0.21** (range $0.11–$0.32) for 31 tasks.
Basis: median historical apply cost per task; 10 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0330 | 52,107 / 14,539 / 18,998 | `ses_db4ec5e38ffemyeDi68c3cDoqn` |
| Apply | $0.1417 | 81,255 / 50,811 / 41,265 | `ses_db4ec5e38ffemyeDi68c3cDoqn` |
| **Total** | **$0.1746** | 133,362 / 65,350 / 60,263 | |
