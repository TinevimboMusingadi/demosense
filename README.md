# DemoSense — Democratic Information System

DemoSense puts the "Frito-Lay" idea from Appendix 4 into practice for the Democratic Party. Clubs and members file **structured** reports. These include local conditions, impact stories, opposition sightings, club health, surveys and requests for information. Every report rolls up instantly by **club → county → state** and by issue. Leadership gets dashboards, maps, alerts and an AI-written morning brief instead of an inbox.

The UI works like Reddit: communities (`d/<club>`), up/down votes, threaded comments, and Hot/New/Top feeds. It uses the Democratic red, white and blue palette in a bold sticker style: thick outlines, hard shadows, stars, stripes and geometric shapes, set in the open-licensed Google Sans font. Dark mode and phone layouts are included.

## What's in the MVP

| Capability (Table 15) | Where |
|---|---|
| Real-time condition reporting + AI summaries, keyword index, charts and maps | `/submit`, `/dashboard` |
| Monthly club health reports | Club pages, `/dashboard` (status, 6-month trends) |
| Personal impact stories (optionally anonymous, consent-to-share flag) | `/submit?type=IMPACT_STORY` |
| Position papers & issue surveys with county roll-ups | `/surveys`, `/submit?type=SURVEY` |
| Opposition monitoring, searchable by medium / audience / place | `/opposition` |
| Shared calendar across every club | `/calendar` |
| Community & cultural knowledge base | "Community knowledge" posts |
| Member expertise directory | `/directory`, `/settings` |
| How-to library ranked by members | `/library` |
| Official requests for information (open → answered) | "RFI" posts |
| Decision support: alerts for spikes, critical reports and clubs in decline | `/dashboard` |
| Call/help center with ticket tracking | `/help` |

Role-scoped permissions: member, club officer, county, state, national and admin. For example, a county chair can acknowledge alerts only for their own county. Officers file their own club's health report. Refresh tokens rotate, and re-use of a token is detected. Rate limiting and an audit log are on from day one.

## Architecture (built to scale nationally)

```
 browser ──► Next.js (Vercel CDN) ──/api/* proxy──► FastAPI (Render, N instances) ──► Postgres 16 (+PostGIS)
                                                        │                         └► Redis (cache, rate limits, queue)
                                                        └── arq worker: AI briefs, alert detection, daily 6am brief
```

- **web/**: Next.js 16, React 19, Tailwind v4, TanStack Query and Recharts. The browser calls `/api/*` on the web domain, and Next.js proxies it to the API, so auth cookies stay first-party.
- **api/**: FastAPI with async SQLAlchemy 2, Alembic, JWT access tokens and rotating refresh tokens (httpOnly cookies), plus argon2.
- **Geography**: state → county → census tract (the appendix's base "grid"), plus districts. Every post carries a county, so it can roll up to any boundary.
- **AI**: the API uses Anthropic's Claude when `ANTHROPIC_API_KEY` is set. Without a key, it writes a statistical brief and a TF-IDF keyword index, so the feature always works.
- **Scaling path**: the API is stateless, so you can add instances. Next steps are a read replica for dashboards, Redis feed caching, and partitioning `posts`/`votes` by state. None of that needs a rewrite.

## Run locally

Prerequisites: Python 3.13 + [uv](https://docs.astral.sh/uv/), Node 22, Postgres 16, Redis. Alternatively, start the database, Redis, API and worker with Docker (the second command builds and starts that stack):

```bash
cp api/.env.example api/.env
```

```bash
docker compose up -d --build
```

The API container runs migrations when it starts. If you use Docker, skip the manual migration step below. Run only the seed step:

```bash
docker compose exec api python -m seed.seed
```

Without Docker, point `api/.env` at your own Postgres and Redis. Then migrate and seed:

```bash
cd api && uv sync && uv run alembic upgrade head && uv run python -m seed.seed
```

```bash
cd api && uv run uvicorn app.main:app --reload --port 8000
```

```bash
cd api && uv run arq app.workers.worker.WorkerSettings
```

The worker is optional: without it, briefs are generated in-process.

```bash
cd web && npm install && npm run dev
```

Open http://localhost:3000. Demo accounts all use the password `demosense`: `demo@demosense.org` (state leader), `county@demosense.org` (Fresno County chair), `officer@demosense.org` (Oakland club officer) and `member@demosense.org` (Redding member). All seed people, clubs and stories are fictional.

## Tests

```bash
cd api && uv run pytest -q
```

The API tests use a `demosense_test` database.

```bash
cd web && npm run lint && npm run typecheck && npm run build
```

The end-to-end smoke test needs the stack running and the `playwright` package:

```bash
cd web && node e2e/smoke.cjs
```

It registers a member, files a report, comments, votes, answers a survey and checks the dashboard.

## Deploy

### Quick demo: everything on Vercel

1. **API project**: import the repo into Vercel with **Root Directory = `api`** (it uses `api/vercel.json`). Add a Neon Postgres database from the Vercel Storage tab and connect it to this project, which sets `DATABASE_URL`. Then set `JWT_SECRET` (a long random string), `COOKIE_SECURE=true`, `ENV=production`, `AUTO_MIGRATE=true` and `SEED_DEMO_DATA=true`. The first request creates the tables and loads the demo data.
2. **Web project**: import the repo again with **Root Directory = `web`** and set `API_URL` to the API project's URL.

Without Redis, rate limiting is off and AI briefs are written in-process. Move the API to Render, below, when you need the background worker.

### Production: API on Render

1. **Database, API and worker on Render**: create a Blueprint from `render.yaml`. Set `CORS_ORIGINS` to your web URL. Optionally set `ANTHROPIC_API_KEY`.
2. **Web on Vercel**: import the repo with **Root Directory = `web`**. Set `API_URL` to the Render API URL.
3. Seed demo data once, if you want it, from a Render shell with `python -m seed.seed`.

Optional uploads: set the `S3_*` variables (Cloudflare R2) to enable presigned photo uploads for opposition evidence. Without them, members paste links.

## Regenerating generated files

- API types for the web app: run `npm run gen:api` in `web/` while the API runs on :8000.
- County map: run `npm run build:map -- <counties.geojson> 06 src/data/ca-counties.json`. Use any GeoJSON whose feature `id` is the 5-digit county FIPS code.

## Roadmap

- Load census-tract boundaries (PostGIS) and congressional districts. The seeded districts are demo groupings only.
- Add more states (the schema is national already).
- SSO, email/SMS digests of alerts, and a companion mobile app.
- Hosted club websites on the shared backend.
