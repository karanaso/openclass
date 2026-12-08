# Design

## Context

See `proposal.md` — Why.

Current state relevant to the approach:

- Students are identified by a school and display name submitted on `src/app/[locale]/s/[token]/page.tsx`. `NameEntryForm` posts to `/api/s/[token]/session`, which binds a signed `student_session` cookie to the share-link token hash.
- Attempts store `studentName`, `normalizedStudentName`, and `studentSchool`; results group students by `normalizedStudentName`. There is no account, stable student ID, or cross-lesson identity.
- Teacher auth uses a signed `teacher_session` cookie (`src/server/auth/session.ts`), argon2 password hashing (`src/server/auth/password.ts`), Redis-backed login throttling (`src/server/auth/rate-limit.ts`), and tenant scoping through `Class.ownerId`.
- The admin area is server-rendered under `src/app/[locale]/admin/`, with an `AdminHeader` navigation and per-page server data loading. Results are computed in `src/server/services/results.ts`.
- `prisma/schema.prisma` uses PostgreSQL, Prisma, and cuid ids. Migrations are committed under `prisma/migrations/`.

## Goals / Non-Goals

**Goals:**

- Add an optional student account with a system-wide numeric Student ID and a secret numeric PIN.
- Link new attempts to the account without breaking guest attempts or existing data.
- Show the Student ID on every teacher result surface and CSV export, and allow filtering by it.
- Provide a tenant-scoped teacher student search by name or Student ID.
- Keep the account flow inside the existing share-link/access-code entry screen.

**Non-Goals:**

- Account recovery, PIN reset, or "forgot PIN" flows.
- Email, phone, or other contact verification.
- Merging existing guest attempts into a newly created account.
- Preventing one person from creating multiple accounts.
- Changing scoring, learning modes, or the teacher account system.
- Cross-teacher student visibility beyond a teacher's own classes.

## Decisions

### `StudentAccount` is a global model; attempts link softly

Add a `StudentAccount` model:

```prisma
model StudentAccount {
  id             String   @id @default(cuid())
  studentId      String   @unique
  pinHash        String
  name           String
  normalizedName String
  school         String
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
  lastLoginAt    DateTime?
  attempts       Attempt[]
  @@index([normalizedName])
}
```

`Attempt` gains `studentAccountId String?`, a relation to `StudentAccount` (`onDelete: SetNull`), and `@@index([studentAccountId])`.

Rationale: the account is independent of any teacher workspace, so a Student ID is genuinely system-wide. A nullable relation keeps guest attempts and all pre-existing rows valid without a backfill. Results can join the relation for the Student ID rather than trusting a client-supplied value. Alternatives: a required account (breaks guest flow) or a denormalized student ID string on every attempt (duplicates and can drift); the relation is the single source of truth.

### Numeric codes use server-side crypto and retry on collision

`src/lib/student-codes.ts` (server-only usage) generates:

- Student ID: 8 digits, `crypto.randomInt(10_000_000, 100_000_000)`, stored as a string.
- PIN: 6 digits, `crypto.randomInt(100_000, 1_000_000)`, stored only as an argon2 hash.

Creation retries on a Prisma unique violation for `studentId` up to a small limit. IDs are random rather than sequential so they do not leak account counts or invite trivial enumeration; the PIN plus throttling is the actual secret. Storing the ID as a string avoids accidental numeric formatting issues and leaves room to change length. Alternatives: a database sequence (enumerable, reveals volume), UUID (not numeric), or a longer PIN (harder for a student to copy); the chosen sizes balance usability and guessing resistance when rate-limited.

### PIN hashing and login throttling reuse existing primitives

Use `hashPassword` / `verifyPassword` from `src/server/auth/password.ts` for the PIN. Extend `src/server/auth/rate-limit.ts` with student-specific keys (`student:fail:ip:<ip>`, `student:fail:id:<studentId>`) and functions `assertStudentLoginAllowed`, `recordStudentLoginFailure`, and `clearStudentLoginFailures`, reusing `LOGIN_MAX_FAILURES` and `LOGIN_WINDOW_SECONDS`. Failed logins return one generic invalid-credentials message so the response does not reveal whether the ID exists.

### Extend the signed student session with optional account claims

`StudentSession` gains optional `studentAccountId` and `studentId`. Name, normalized name, and school still come from the account and remain the values used for attempt persistence and display. The cookie stays bound to the share-link token hash, so an account login is still scoped to the lesson link the student opened. `getStudentSessionFromRequest` is unchanged in shape.

Rationale: keeping one signed session avoids a second cookie and preserves the existing access guard. The account claims are server-signed, so a client cannot self-assign a Student ID.

### Account routes follow the existing session route

New routes under `src/app/api/s/[token]/account/`:

- `POST create`: validate school and name with `isValidSchoolName`/`isValidStudentName`, generate codes, hash the PIN, create the account, create the student session for this token, and return `{ studentId, pin, name, school }` exactly once.
- `POST login`: validate `studentId` and `pin`, apply throttling, verify the hash, update `lastLoginAt`, create the session with the account identity, and return `{ studentId, name, school }`.

Both resolve `resolveStudentAccess(token)` first and use `withPublic` + `assertSameOrigin` conventions already used by mutation routes. Creation returns the plaintext PIN only in this response; no later endpoint returns it.

### Entry UI adds an account panel without replacing guest entry

`NameEntryForm` keeps the guest school/name form and Start action. A secondary control opens an inline panel with two modes:

- **Create account**: reuses the entered school and name (or its own fields), posts to the create route, then shows the issued Student ID and PIN once with a "save these" warning. The session cookie is already set; pressing "Continue" calls `router.refresh()` to enter the lesson. Not refreshing automatically is what lets the student read the PIN.
- **Log in**: Student ID and PIN fields, posts to the login route, then refreshes into the lesson.

On account success the client also stores the account identity in `localStorage` alongside the existing school/name memory so a returning browser can offer the ID (never the PIN). The PIN is never persisted client-side.

### Attempt creation accepts optional account context

Extend `CreateAttemptInput` and the questionnaire/game service inputs with optional `studentAccountId`, and pass the value from the student session through the existing API routes. `createAttempt` writes the relation. Drafts, deck views, and self-assessments remain keyed by normalized name; the account is attached only to persisted attempts. This keeps the change focused and avoids altering resume and progress keys.

### Results group by account first, then normalized name

In `src/server/services/results.ts`:

- Include `studentAccount: { select: { studentId: true } }` on attempts.
- Add `studentId: string | null` to attempt rows and student rows.
- Group students by `studentAccountId ?? normalizedStudentName`. A signed-in student therefore groups across name variations, while guests keep today's behavior.
- Compute `uniqueStudents` with the same key.
- Add an optional `studentId` filter to `getLessonResults` and `getClassResults`; resolve it to `studentAccountId` and restrict attempts before aggregation. A non-matching filter returns empty aggregates, not unrelated attempts.
- Add `student_id` to both CSV exports.

Pages read `searchParams.studentId`, render a small filter form, and keep the filter in the URL so it is shareable and survives reloads.

### Teacher student directory aggregates owned attempts, not a global list

Add `searchStudents(ownerId, query)` in a new `src/server/services/student-directory.ts`:

- Query completed attempts for lessons in classes owned by `ownerId`, selecting only the fields needed to build rows.
- Group in memory with the same account-first key as results.
- Treat an all-digit query as an exact Student ID match; otherwise match normalized name contains. Trim and normalize the query; an empty query returns nothing.
- Return Student ID (nullable), name, school, graded attempt count, distinct lesson count, and graded average, capped at a reasonable result limit.

The new page `src/app/[locale]/admin/students/page.tsx` is a server component with a GET form (`?q=`) and a results table. A navigation link is added to `AdminHeader`. Because the source query is already scoped by `class.ownerId`, the directory inherits tenant isolation without a separate ownership check per row.

## Risks / Trade-offs

- **Numeric IDs are enumerable** → IDs are public by design; the PIN is the secret. Per-IP and per-ID throttling plus a 6-digit PIN space make brute force impractical. Accept residual risk.
- **Lost PIN means a lost account** → No recovery flow is in scope. The confirmation UI warns students to save both codes, and guest entry remains available. A future change can add teacher-assisted or recovery-code reset.
- **PIN shown only once** → A student who reloads during confirmation loses the plaintext PIN. The account still exists and their session is active; they can continue this session, but cannot log in later without the PIN. The warning is prominent and "Continue" is the only action.
- **Duplicate accounts** → One student may create several accounts under different names. This is accepted for a low-friction classroom tool; attempts stay distinct.
- **Existing attempts have no Student ID** → They remain visible by name and show a blank ID. No destructive backfill is attempted because names are ambiguous.
- **Grouping change can reclassify students** → Account students group by account instead of normalized name. Guest grouping is unchanged. Because old attempts are unlinked, a student's account and guest history may appear as separate rows; the design does not merge them.
- **Directory cost grows with attempts** → The search loads owned completed attempts and groups in memory. It selects narrow columns and caps results; if a teacher accumulates a very large history, a future index/materialized view can replace it without changing the API or UI.
- **Session claim size** → Two small string claims are added to the JWT; this stays well below cookie limits.
- **localStorage stores the Student ID** → The ID is public and non-secret. The PIN is never written to the browser store.

## Migration Plan

1. Add `StudentAccount`, the `Attempt.studentAccountId` relation, and the index in one Prisma migration. All new columns are nullable or new tables, so deployment is backward compatible.
2. Deploy code that creates/uses accounts. Existing sessions without account claims continue to work as guest sessions; `StudentSession` parsing treats the new claims as optional.
3. Existing attempts and results keep working with no backfill. CSV gains a column and result pages gain an optional filter.
4. Rollback: revert the code. The new tables/columns are unused by old code and can be dropped later in a separate cleanup migration; no data must be migrated back.

## Open Questions

None that would change the specs, approach, or task breakdown. Recovery/reset and account merging are intentionally deferred.
