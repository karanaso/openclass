# Proposal

## Why

Students currently identify themselves only by typing a school and name, so the same student is recognized by a normalized name that can change between visits, collide with a classmate, or be mistyped. Teachers cannot reliably follow one student across lessons or look a student up quickly. A durable, system-wide student identity lets students log in consistently and lets teachers query and read results by a stable Student ID while keeping the existing account-free entry path available.

## What Changes

- Add optional student accounts. On the student entry screen, alongside the existing school and name fields, a student can create an account or log in.
- On account creation, generate two system-wide numeric identifiers: a public **Student ID** (displayed in results and used for lookup/stats) and a secret numeric **PIN** used to log in. Store the school and student name under the account.
- Let a logged-in student start a lesson without retyping school and name; the account supplies that identity, and attempts are linked to the Student ID.
- Keep guest entry working exactly as today. Guests have no Student ID and their attempts remain name-based.
- Show the Student ID wherever results are shown: lesson attempt lists, per-student summaries, class summaries, and CSV exports. Allow results to be filtered by Student ID.
- Add a teacher-console student search page that finds students by name or Student ID across the classes the signed-in teacher owns, showing the Student ID and performance summary.
- Scope the student search and all result reads to the teacher's own classes; student accounts and Student IDs are global and not owned by a teacher.
- **BREAKING (data model):** attempt persistence gains an optional student account reference. Existing attempts keep working with no linked account.

## Capabilities

### New Capabilities

- `student-accounts`: system-wide student account creation, numeric Student ID and secret PIN generation, login/logout, and the identity stored under an account.
- `student-directory`: teacher-facing lookup of students by name or Student ID across the classes the teacher owns, with the student's ID and performance summary.

### Modified Capabilities

- `student-experience`: the entry screen gains create-account/login actions while preserving guest school-and-name entry, and a logged-in student is identified from the account.
- `assessment-results`: attempts carry an optional Student ID, every result surface and CSV export displays it, results can be filtered by Student ID, and the personal-data requirement accounts for the stored credential.
- `tenant-isolation`: student accounts and Student IDs are system-wide, while the teacher student directory and result reads remain scoped to the teacher's own classes.

## Impact

- **Database:** `prisma/schema.prisma` and a new migration for a `StudentAccount` model with a unique numeric Student ID, a unique PIN hash, normalized name, school, and timestamps; `Attempt` gains an optional `studentAccountId` relation and index.
- **Student auth:** new student account routes and services under `src/server/student/` and `src/app/api/s/[token]/account/`; extend the signed student session in `src/server/auth/student.ts` to optionally carry the Student ID and account id.
- **Student entry:** `src/app/[locale]/s/[token]/page.tsx`, `src/components/student/name-entry-form.tsx`, `src/lib/student-identity.ts`, and the session route.
- **Results:** `src/server/services/results.ts`, `src/app/[locale]/admin/lessons/[lessonId]/results/page.tsx`, `src/app/[locale]/admin/classes/[classId]/results/page.tsx`, and CSV export routes.
- **Teacher console:** new student search page under `src/app/[locale]/admin/students/` with a client search component, plus navigation entry.
- **Attempt creation:** `src/server/repositories/attempts.ts`, questionnaire and game services, and the access/identity guards.
- **i18n:** new keys in `messages/en.json` and `messages/el.json`.
- **Tests:** unit tests for ID/PIN generation and normalization, integration tests for signup/login and ID-linked attempts, results/search tests, and an e2e student-account flow.
