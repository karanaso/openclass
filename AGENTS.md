# AGENTS.md

Guidance for coding agents working in this repository.

## What this is

**LessonLab** (package name `opencode-class`) is a self-hosted, multi-tenant classroom app. Teachers upload class PDFs; a background pipeline extracts the text and uses an AI provider to generate bilingual (Greek/English) summaries, topics, study cards, a questionnaire, game questions, and AI-proposed resources. Students open a lesson through a share link or 9-digit lesson code, enter a name (or optional student account), and use tabs for the summary, PDF, cards, resources, four game modes, quiz, and a fixed self-assessment rubric.

Stack: Next.js 15 App Router · React 19 · TypeScript (strict) · PostgreSQL 16 + Prisma · Redis + BullMQ · OpenAI (or deterministic mock) · Tailwind CSS · next-intl.

## Quick start

Requirements: Node.js 22+, npm (the repo uses `package-lock.json`), Docker for integration tests, and Chrome for Playwright.

```bash
cp .env.example .env
# Set AUTH_SECRET (>= 32 chars). For local work without OpenAI: AI_PROVIDER=mock

docker run -d --name lessonlab-postgres \
  -e POSTGRES_USER=lessonlab -e POSTGRES_PASSWORD=lessonlab -e POSTGRES_DB=lessonlab \
  -p 5432:5432 postgres:16-alpine
docker run -d --name lessonlab-redis -p 6379:6379 redis:7-alpine

npm install
npx prisma migrate deploy
npm run db:seed
npm run dev     # web on http://localhost:3000
npm run worker  # BullMQ pipeline, run in a second terminal
```

The web app and worker are separate processes. Uploads are queued, not processed in the request; nothing becomes `READY` without a running worker.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run worker` | BullMQ worker (`src/worker/index.ts`) |
| `npm run typecheck` | `tsc --noEmit`; must pass |
| `npm run lint` | `next lint` (`next/core-web-vitals`) |
| `npm test` | Vitest unit + component tests (excludes integration) |
| `npm run test:integration` | Vitest + Testcontainers (needs Docker) |
| `npm run test:e2e` | Playwright (`e2e/`) against `localhost:3000` |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run db:migrate` | `prisma migrate deploy` |
| `npm run db:seed` | Seed demo data (skipped when `NODE_ENV=production`) |
| `npm run backup` / `npm run restore` | `scripts/backup.sh` / `scripts/restore.sh` |
| `npm run opsx-cost` | Track OpenSpec change cost in a ticket |

Local development seed account: `demo` / `demo-password`. Never rely on it in production.

## Repository map

```
src/app/                     Next.js App Router
  [locale]/                  locale-prefixed pages (el default, en)
    admin/                   teacher console (server components)
    login/                   teacher login/registration
    s/[token]/               student share-link + lesson pages
  api/admin/                 teacher/super-admin APIs
  api/auth/                  teacher login/logout
  api/s/...                  public student/share-link APIs
  api/health/                health check
src/components/
  admin/                     teacher-facing client components
  student/                   lesson/game/quiz client components
  ui/                        Tailwind primitives (button, card, input, alert, badge, label)
  auth/, theme/              shared client UI
src/server/
  auth/                      teacher + student sessions, passwords, invites, rate limits
  services/                  business logic (classes, results, generation, resources, ...)
  repositories/              ownership, attempts, lesson status, publication
  student/                   student lesson data, questionnaire, games (server-authoritative)
  generation/                provider, prompts, schemas, validation, orchestration, usage
  storage/                   local filesystem media storage
  pdf/                       PDF extraction and resource extraction
  http.ts, db.ts, queue.ts, redis.ts
src/lib/                     shared pure helpers (errors, env, i18n/locale, format, ...)
src/worker/                  BullMQ processors (extract, generate)
prisma/                      schema, migrations, seed
messages/                    el.json + en.json UI catalogs
tests/                       Vitest unit/component + integration tests
e2e/                         Playwright specs, helpers, global setup
docs/                        feature/operator documentation
openspec/                    spec-driven changes + main capability specs
tickets/                     per-change ticket records (including cost ledger)
scripts/                     backup/restore, Docker push, opsx-cost, cleanup
docker/                      container entrypoints and env validation
```

Path alias: `@/*` maps to `./src/*`. Use it instead of relative climbs.

## Architecture and request flow

Typical API route:

1. Export `runtime = "nodejs"` and `dynamic = "force-dynamic"`.
2. Wrap the handler in `withAdmin`, `withSuperAdmin`, or `withPublic` from `src/server/http.ts`.
3. For any non-GET mutation, pass `{ mutation: true }` so `assertSameOrigin` enforces CSRF protection.
4. Validate input with Zod inside the service (or at the route edge) and call a service.
5. Return with `json(...)`.

- **Errors:** throw `AppError` subclasses from `src/lib/errors.ts` (`UnauthorizedError`, `NotFoundError`, `ValidationError`, `ConflictError`, `RateLimitError`, ...). `toErrorResponse` produces `{ error: { code, message, details } }`; never leak internal errors. Zod errors become 422 with flattened details.
- **Services:** business logic lives in `src/server/services/*` and `src/server/student/*`, not in route handlers or components. Services accept an injectable `db: PrismaClient = defaultPrisma` parameter and take `ownerId`/session context explicitly.
- **Ownership:** every teacher read/write is tenant-scoped. Use `requireOwnedClass` / `requireOwnedLesson` / `requireOwnedAttempt` from `src/server/repositories/ownership.ts`, or include `class: { ownerId }` in the Prisma `where`. A missing tenant check is a security bug.
- **Public student APIs:** resolve the share link with `resolveStudentAccess`, then call `requireStudentContext(request, token)`; assert the lesson belongs to the share (class link vs lesson link) before returning data. The student session is bound to the share-link token hash, so a session from one link cannot read another link's lesson.
- **Server components:** call services directly (as admin pages do); client components call the JSON APIs. Do not import server-only modules into `"use client"` files.

## TypeScript and code style

- TypeScript is strict with `noUnusedLocals` and `noUnusedParameters`. Do not weaken `tsconfig.json` or add `any`/`@ts-ignore` to get green.
- Existing style: 2-space indentation, double quotes, semicolons, trailing commas, named exports. Match surrounding code.
- Prefer small pure helpers in `src/lib/`. Domain logic that touches the database belongs under `src/server/`.
- Use `src/lib/format.ts` for dates, numbers, percentages, and durations (locale-aware `Intl`), not ad-hoc formatting.
- Keep comments sparse and explain *why*; the code should explain *what*.
- Commit messages follow Conventional Commits with a scope, e.g. `feat(assessment): ...`, `fix(seed): ...`, `test(e2e): ...`, `docs(openspec): ...`.

## i18n (required for all UI copy)

- Locales are `el` (default) and `en`, always prefixed: `/el/...`, `/en/...`.
- All user-visible copy goes in `messages/el.json` **and** `messages/en.json`. `tests/messages.test.ts` fails if the key sets differ. Do not hardcode UI strings in components.
- Use `useTranslations` in client components and `getTranslations` in server components. Use ICU placeholders for interpolation (`"Card {current} of {total}"`).
- Import `Link`, `redirect`, `useRouter`, `usePathname` from `@/i18n/navigation`, not directly from `next/*`, so locale prefixes are preserved.
- Next.js 15 `params` is a `Promise`: `const { locale, lessonId } = await params;`. In locale pages, call `setRequestLocale(locale)` before translations.
- Generated lesson content is stored per locale (`CardTranslation`, `QuestionTranslation`). Answer keys and option ids are locale-independent; keep `el`/`en` option ids aligned. Student mode falls back to the lesson's source locale and shows a visible fallback notice.

## UI conventions

- Use the primitives in `src/components/ui/` and `cn()` from `src/lib/cn.ts`. Icons are `lucide-react`; animation is `framer-motion`.
- Style with Tailwind semantic tokens (`bg-card`, `text-muted-foreground`, `border-input`, ...) so light/dark themes work. Theme classes and `data-theme-preference` are managed by `src/lib/theme.ts`.
- Preserve `data-testid` attributes and Greek UI labels used by Playwright; tests select by Greek label text in several places.
- Games and questionnaires are client views over server-authoritative state. Never compute or trust a final score, correct answer, lifeline result, or deadline locally.

## Domain invariants to preserve

- **Server-authoritative assessment.** Active question/game payloads must never include the correct option, explanation, answer key, memory-pair mapping, or lifeline outcome before the server decides. Clients submit choices; the server scores.
- **One active game per student, lesson, and game kind.** A reload resumes state; `Attempt.state` holds mode-specific JSON. Millionaire, Speed Round, and Survival write `AttemptAnswer` rows; Memory Match stores its board in `state` and is practice-only. Inactive sessions expire after four hours (`GAME_TTL_MS` in `src/server/student/games/shared.ts`).
- **Memory Match is excluded** from graded averages, pass rates, distributions, and per-student averages, while remaining visible in attempt lists and CSV. Do not "fix" this by scoring it.
- **Bilingual generation contract.** Cards/questions must cite a real source page; counts must respect `CARD_MIN/MAX`, `QUESTIONNAIRE_MIN/MAX`, `GAME_MIN/MAX`; true/false has exactly two options and multiple choice exactly four; option ids must align across locales. Publication is atomic: a failed regeneration keeps the previous artifacts, and a failed lesson becomes `FAILED` with the reason on `GenerationJob`.
- **Summary is required** for a successful generation; topics are best-effort. Teacher-edited topics (`topicsEdited`) survive regeneration; manual card/question edits do **not** — regeneration replaces them, so keep the warning UI.
- **Access codes** are 9-digit convenience credentials (not secrets), stored in plain text, regenerable by the teacher. Share links are the revocable/expiring credential and are stored hashed.
- **Student identity:** guest entry by school + name must keep working. Student accounts are optional and system-wide; a Student ID is public, a PIN is secret and stored only as a hash. Never log or return a PIN after creation, and never accept a client-supplied Student ID without verifying the signed session/account.
- **Privacy:** never send student names, attempts, results, or other personal data to the AI provider. Prompts must stay grounded in lesson text.

## Database and migrations

- `prisma/schema.prisma` is the source of truth. IDs are `cuid()` strings. Deleting a class/lesson cascades to content and attempts; media cleanup is handled separately.
- Create migrations with `npx prisma migrate dev --name <snake_case_name>`; commit the generated SQL under `prisma/migrations/`. Never edit an already-applied migration. Production and Docker use `prisma migrate deploy` (forward-only).
- For nullable additions, keep existing rows valid and avoid a backfill requirement. Link new optional data softly (e.g. `onDelete: SetNull`) when guest/legacy records must survive.
- Run `npx prisma generate` after schema changes (or `npm run db:generate`); update `prisma/seed.ts` if new seed data is needed.

## Background pipeline and storage

- Enqueue pipeline work with `enqueueStage` (`src/server/queue.ts`); the queue is `lesson-pipeline`, stages are `extract` then `generate`. Job ids combine lesson, stage, `jobVersion`, optional locale and `runId`; stages must be idempotent and check cancellation/version before writing.
- Lesson statuses: `QUEUED → EXTRACTING → GENERATING → READY`, or `FAILED` / `CANCELLED`. Retrying increments `jobVersion`; regenerate instead of mutating published artifacts in place.
- The worker retries with exponential backoff up to `GENERATION_MAX_ATTEMPTS`; a permanent failure records the error on the job and lesson.
- Media lives under `STORAGE_ROOT` with keys like `lessons/<id>/<uuid>.pdf`. Always go through `src/server/storage` (`safeStorageKey` rejects traversal). Delete a lesson/class by deleting its storage prefix; cancellation keeps the original PDF for retry.
- `AI_PROVIDER=mock` is deterministic and must keep working for tests and keyless development. OpenAI requests use strict JSON Schema structured outputs and omit `temperature` (reasoning models reject it). Prompt version and token/cost usage are recorded per job.

## Testing expectations

Test layers:

- **Unit/component:** `tests/*.test.ts(x)`, Vitest node environment by default. Component tests start with `// @vitest-environment jsdom`, wrap with `NextIntlClientProvider`, and mock `@/i18n/navigation` / `next/navigation` as existing tests do. Use Testing Library.
- **Integration:** `tests/*.integration.test.ts`, run separately with `npm run test:integration`. They spin up PostgreSQL + Redis with Testcontainers (`tests/helpers/infra.ts`), run migrations, and use `tests/helpers/accounts.ts` / `pdf.ts`. Import modules that read env/construct clients **after** setting `process.env` and calling `resetEnvCache()` / `resetStorage()`. Files run serially.
- **E2E:** `e2e/*.spec.ts`, Playwright, Chrome channel, Greek locale, one worker. `e2e/global-setup.ts` seeds the `demo` teacher, starts a worker with `AI_PROVIDER=mock`, and cleans up classes created during the run. `playwright.compose.config.ts` runs only `student.spec.ts` against Compose on port 3100.
- The Playwright dev server reuses an existing server on port 3000; make sure the app and worker are running against the same database before debugging failures.

Before considering work complete, run at least:

```bash
npm run typecheck
npm run lint
npm test
```

Then run the relevant integration and Playwright suites for the area you changed. Do not silence a failing test just to pass; fix the code or, if the expectation is genuinely obsolete, update the test with the behavior change.

## OpenSpec and ticket workflow

This repository uses OpenSpec for spec-driven changes:

- Main capability specs: `openspec/specs/<capability>/spec.md` (requirements + scenarios).
- Active changes: `openspec/changes/<change-name>/` with `proposal.md`, `design.md`, delta `specs/`, and `tasks.md`; completed changes are archived under `openspec/changes/archive/`.
- `.opencode/commands/` and `.opencode/skills/` provide the `opsx-*` workflows (propose, apply, update, sync, archive, explore).
- Before starting feature work, check `openspec/changes/` for an active change and follow its `tasks.md`. Implementation should match the proposal/design and delta specs. Archive only after implementation and verification are complete.
- `tickets/<YYYY-MM-DD-slug>/ticket.md` records the original request, clarifications, and an `opsx-cost` ledger. Treat the cost HTML comment as generated data; don't hand-edit it.

If a request is a new feature or behavior change and no change exists, prefer the propose workflow before writing code.

## Docker, deployment, and operations

- `docker-compose.yml`: `web` (port 3100 → 3000, runs migrations in the entrypoint), `worker`, `postgres`, `redis`, shared `media` volume at `/data`. Worker starts only after the web health check passes.
- `Dockerfile` targets: `web`, `worker`, and `all-in-one` (bundles PostgreSQL 16, Redis, web, and worker under `/data` for single-node use). All-in-one is not a horizontally scalable production replacement.
- `GET /api/health` reports env/database/redis/storage checks; use it when debugging startup.
- Backups cover PostgreSQL and media; restore is `scripts/restore.sh`. Migrations are forward-only — take a backup before upgrading.
- Docs live in `docs/`: `auth.md`, `i18n.md`, `generation.md`, `games.md`, `deployment.md`, `operations.md`, `access-codes.md`, `resources.md`, `account-administration.md`. Update the relevant doc when behavior changes.

## Environment and secrets

- Never commit `.env`, keys, generated media, or database dumps.
- `AUTH_SECRET` (>= 32 chars) signs teacher and student JWTs; rotating it invalidates all sessions.
- `AI_PROVIDER=openai` requires `OPENAI_API_KEY`; use `mock` for tests, CI, and keyless development.
- Relevant limits: `MAX_UPLOAD_BYTES`, `MAX_PDF_PAGES`, `GENERATION_MAX_ATTEMPTS`, `DEFAULT_PASS_THRESHOLD`, `CARD_*`, `QUESTIONNAIRE_*`, `GAME_*`, `LOGIN_MAX_FAILURES`, `LOGIN_WINDOW_SECONDS`, `LESSON_CODE_MAX_FAILURES`, `LESSON_CODE_LOCKOUT_SECONDS`.
- Passwords and numeric PINs are hashed with argon2. Login and access-code lookups are rate-limited in Redis. Do not add a path that bypasses throttling or origin checks.
