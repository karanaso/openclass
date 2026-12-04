# Add a summary generated from each uploaded PDF

- Change: `add-lesson-summary`
- Created: `2026-12-04`
- Status: implemented
- Implemented: `2026-12-04`

## Request

I would add a new feature. When a pdf is uploaded a summary should be generated. This summary should be displayed "When a lesson is opened" (add maybe a new tab as first tab). Also when rendering all class lessons via the class link.

## Implementation

- Completed: 2026-12-04
- Tasks: 21/21
- Verification: `npm run typecheck`; `npm run lint`; `npm test` (351 tests); `npm run test:integration` (all suites pass; one Testcontainers port timeout was rerun successfully); `npm run test:e2e` (25 tests); clean-database migration plus upload/mock summary, Summary-first, class-link preview, and regeneration preservation/replacement checks.

## Cost

<!-- opsx-cost:{"version":1,"stages":[{"stage":"propose","session":"ses_dbf14cbc5ffeyOf6LgMF1sIHMr","sessionCost":0.04394437,"input":101529,"output":13252,"reasoning":21807,"at":"2026-12-04T12:02:50.759Z"},{"stage":"apply","session":"ses_dbf14cbc5ffeyOf6LgMF1sIHMr","sessionCost":0.17929027,"input":194139,"output":54083,"reasoning":50312,"at":"2026-12-04T12:42:06.834Z"},{"stage":"archive","session":"ses_dbf14cbc5ffeyOf6LgMF1sIHMr","sessionCost":0.20324928,"input":218492,"output":58637,"reasoning":57076,"at":"2026-12-04T12:46:28.179Z"}],"estimate":{"amount":0.18531196,"low":0.09265598,"high":0.27796794,"tasks":21,"perTaskCost":0.00882438,"basis":"median historical apply cost per task","samples":6,"at":"2026-12-04T12:02:53.426Z"}} -->

Total (propose → apply → archive): **$0.2032**. Updated 2026-12-04T12:46:28.180Z.

Estimate: **$0.19** (range $0.09–$0.28) for 21 tasks.
Basis: median historical apply cost per task; 6 historical apply samples.

Estimated from OpenCode session cost, including subagent sessions. A session shared with unrelated work is counted in full, so treat this as an upper-bound estimate.

| Stage | Cost | Tokens (in / out / reasoning) | Session |
| --- | ---: | ---: | --- |
| Propose | $0.0439 | 101,529 / 13,252 / 21,807 | `ses_dbf14cbc5ffeyOf6LgMF1sIHMr` |
| Apply | $0.1353 | 92,610 / 40,831 / 28,505 | `ses_dbf14cbc5ffeyOf6LgMF1sIHMr` |
| Archive | $0.0240 | 24,353 / 4,554 / 6,764 | `ses_dbf14cbc5ffeyOf6LgMF1sIHMr` |
| **Total** | **$0.2032** | 218,492 / 58,637 / 57,076 | |
