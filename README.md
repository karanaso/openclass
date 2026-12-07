# LessonLab

Turn class PDFs into interactive lessons: study cards, a bilingual quiz bank, four game modes including a Millionaire-style game, and per-student assessment — from one teacher upload and one student share link.

## Features

- Multi-tenant teacher accounts with username/password registration and super-admin controls
- Classes, bulk PDF upload, private storage, durable background processing
- OpenAI-generated, source-grounded content in Greek and English
- AI-generated bilingual lesson summaries, shown as the first lesson tab and previewed in class share links
- AI-generated bilingual lesson topics that teachers can edit
- A fixed bilingual self-assessment rubric for every quiz and game, with optional 1–5 star student ratings
- A student-facing Rubric tab plus a self-assessment card on quiz and game results
- Enriched per-lesson results dashboards with score distribution, per-student performance, and aggregate self-assessment statistics
- AI-proposed game and video resources that teachers review before students see them
- Student share links, name-only entry, no accounts
- Millionaire, Speed Round, Survival, and Memory Match game modes with server-authoritative scoring
- PDF, cards, games, and questionnaire in one tabbed lesson
- Server-authoritative scoring, attempts, per-question analytics, CSV export
- Self-hosted Docker Compose stack with PostgreSQL and Redis
- Optional SQLite backend with one isolated database per subdomain

## Stack

Next.js 15 · TypeScript · PostgreSQL 16 or SQLite · Prisma · Redis · BullMQ · OpenAI · Tailwind CSS

## Local development

```bash
cp .env.example .env
# Set AUTH_SECRET, and either OPENAI_API_KEY or AI_PROVIDER=mock

docker run -d --name lessonlab-postgres -e POSTGRES_USER=lessonlab \
  -e POSTGRES_PASSWORD=lessonlab -e POSTGRES_DB=lessonlab -p 5432:5432 postgres:16-alpine
docker run -d --name lessonlab-redis -p 6379:6379 redis:7-alpine

npm install
npx prisma migrate deploy
npm run db:seed
npm run dev          # web on http://localhost:3000
npm run worker       # background pipeline, in another terminal
```

Set `AI_PROVIDER=mock` to develop without external keys.

### SQLite without PostgreSQL

To run the app without PostgreSQL, set the following in `.env` and skip the PostgreSQL container and `prisma migrate deploy`:

```bash
DB_PROVIDER=sqlite
SQLITE_DATA_DIR=./data/sqlite
TENANT_BASE_DOMAIN=localhost
# DATABASE_URL is not required
```

Then run `npm run dev` and open `http://localhost:3000` for the `main` database, or `http://app1.localhost:3000` for the `app1` database. Each subdomain is a separate tenant with separate accounts, data, media, and worker jobs. The first request creates and migrates the tenant database. See `docs/deployment.md#start-with-sqlite-and-host-based-tenants`.

## Production

```bash
cp .env.example .env
# Set AUTH_SECRET, OPENAI_API_KEY, and APP_BASE_URL
docker compose build
docker compose up -d
```

See `docs/deployment.md` and `docs/operations.md`.

## Single container

The `all-in-one` target bundles the web app, worker, PostgreSQL 16, and Redis into one image for demos, evaluation, and small single-node deployments. It needs no PostgreSQL, Redis, or Compose on the host.

```bash
docker build --target all-in-one -t lessonlab:all-in-one .

docker run -d --name lessonlab \
  -p 3000:3000 \
  -e AUTH_SECRET="$(openssl rand -base64 48)" \
  -e OPENAI_API_KEY='sk-...' \
  -e APP_BASE_URL='http://localhost:3000' \
  -v lessonlab-data:/data \
  lessonlab:all-in-one

curl -fsS http://localhost:3000/api/health
docker logs -f lessonlab
```

To run without an OpenAI key, add `-e AI_PROVIDER=mock`.

Everything persistent (PostgreSQL, Redis, and uploads) lives under `/data`, so keep the `lessonlab-data` volume. The first start initializes the database and applies migrations; later starts reuse it. Stop with `docker stop lessonlab`.

Add `-e DB_PROVIDER=sqlite -e SQLITE_DATA_DIR=/data/sqlite -e TENANT_BASE_DOMAIN=localhost` to run the same image without embedded PostgreSQL.

This mode is not a replacement for the Compose stack: it does not scale horizontally and has no built-in replication or backup. See `docs/deployment.md#single-container-mode` for configuration, upgrades, backups, and limitations, and run `./scripts/docker-push.sh` to publish the image to Docker Hub.

## Tests

```bash
npm test                 # unit
npm run test:integration # PostgreSQL + Redis via Testcontainers
npx playwright test      # end-to-end against localhost:3000
npx playwright test --config playwright.compose.config.ts  # against Compose
```

## Documentation

- `docs/auth.md` — credentials, sessions, throttling
- `docs/i18n.md` — Greek/English workflow
- `docs/generation.md` — prompts, models, validation, cost
- `docs/deployment.md` — Docker, sizing, secrets
- `docs/sqlite.md` — SQLite mode, subdomain tenants, migrations, backups
- `docs/operations.md` — backup, restore, incident checklist

## License

MIT — see `LICENSE`. The software is provided “as is”, without warranty, and the authors are not liable for damages arising from its use. This is a standard license disclaimer, not legal advice.
