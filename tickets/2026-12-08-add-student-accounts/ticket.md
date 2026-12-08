# Add student accounts with system-wide numeric IDs

- Change: `add-student-accounts`
- Created: `2026-12-08`
- Status: implemented
- Implemented: `2026-12-08`

## Request

lets change how a user/student is identified in the system. now he types in the school name and his name. On the screen that the student enter school name and his name we should add a button for a user to create a new account or login. Once the button is clicked two numerical ids should be given to him and the school name/student name to be stored under it. the codes should be system wide. also when having stats we should be able to query based on student id. and all results should display his id. in the teacher console we should be able to search a student based on his name or id.

## Clarifications

- The two numeric identifiers are a system-wide **Student ID** (public, displayed in results and used for stats/search) and a **secret numeric PIN** used to log in. Both are generated at account creation.
- Accounts are **optional**: the existing name/school guest entry stays. When a student is logged in, name/school are stored in the account and attempts are linked to the Student ID.
- The teacher console gets a **new cross-class student search page** (scoped to the teacher's own classes) searching by name or Student ID and showing ID plus performance.
- **All result surfaces** show the Student ID (lesson attempt lists, per-student summaries, class summaries, CSV exports), and results can be **filtered by Student ID**.

## Implementation

- Completed: `2026-12-08`
- Tasks: 29/29
- Verification: `npm test` (391 tests), `npm run test:integration` (227 tests), `npm run typecheck`, `npm run lint`, `npx playwright test e2e/student.spec.ts` (6 tests)

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dabeff59affeMVdWL9aQufG50x","sessionCost":0.0320669,"input":71888,"output":15447,"reasoning":8870,"at":"2026-12-08T05:14:53.913Z"},{"stage":"apply","session":"ses_dabeff59affeMVdWL9aQufG50x","sessionCost":0.16886444,"input":163114,"output":66013,"reasoning":27615,"at":"2026-12-08T06:33:49.077Z"},{"stage":"archive","session":"ses_dabeff59affeMVdWL9aQufG50x","sessionCost":0.18342103,"input":181127,"output":68921,"reasoning":29330,"at":"2026-12-08T06:49:35.355Z"}],"estimate":{"amount":0.21038048,"low":0.10519024,"high":0.31557072,"tasks":29,"perTaskCost":0.0072545,"basis":"median historical apply cost per task","samples":8,"at":"2026-12-08T05:14:55.670Z"}} -->

Total (propose → apply → archive): **$0.1834**. Updated 2026-12-08T06:49:35.356Z.

Estimate: **$0.21** (range $0.11–$0.32) for 29 tasks.
Basis: median historical apply cost per task; 8 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0321 | 71,888 / 15,447 / 8,870 | `ses_dabeff59affeMVdWL9aQufG50x` |
| Apply | $0.1368 | 91,226 / 50,566 / 18,745 | `ses_dabeff59affeMVdWL9aQufG50x` |
| Archive | $0.0146 | 18,013 / 2,908 / 1,715 | `ses_dabeff59affeMVdWL9aQufG50x` |
| **Total** | **$0.1834** | 181,127 / 68,921 / 29,330 | |
