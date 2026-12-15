# FiereLink

Mobile-first tool to help volunteers organise Corsican fairs: programme and stands, volunteers, communication. See [doc/](doc/) for the challenge statement.

## Architecture

```text
.
├── back/                     FastAPI REST API (Python 3.13, uv)
│   ├── app/
│   │   ├── main.py           App factory: CORS, error handlers, routers
│   │   ├── cli.py            Admin commands (create-admin, seed-demo, purge-personal-data, send-shift-reminders)
│   │   ├── api/
│   │   │   ├── router.py     /api/v1 aggregator
│   │   │   ├── deps.py       DB session, current user, admin, access token, rate limits
│   │   │   ├── scope.py      Tenant isolation: every row resolves to its organization and fair
│   │   │   ├── crud.py       Generic CRUD router (nested collections, reference checks)
│   │   │   ├── resources.py  The module resources served by the generic router
│   │   │   ├── hooks.py      Business rules run by the generic router (fees, stands...)
│   │   │   ├── files.py      Upload and download helpers
│   │   │   └── routes/       Dedicated routes: auth, organizations, users, exhibitors,
│   │   │                     fairs, files, public fairs, account-free links, survey
│   │   ├── core/             Settings, security (Argon2, JWT, opaque tokens), error format
│   │   ├── db/               Declarative base, column helpers, session
│   │   ├── models/           SQLAlchemy models, one module per domain
│   │   ├── schemas/          Pydantic input and output models
│   │   └── services/         Mail, storage, pricing, legal IDs, privacy, rate limit, demo data
│   ├── migrations/           Alembic environment, revisions in versions/
│   └── tests/                Pytest, against a dedicated test database and Mailpit
├── front/fierelink/          Next.js PWA (React, TypeScript, Tailwind)
│   ├── proxy.ts              Sends paths without a language to /fr, /it or /co
│   ├── app/[lang]/           Pages: home, fair, forms, personal links, survey, login,
│   │                         invitation, organizer dashboard; server actions next to them
│   ├── app/api/              Routes that stream images and documents from the API
│   ├── components/           UI primitives (fields, buttons, notices) and feature components
│   └── lib/                  Typed API client, session and link cookies, i18n, form parsing
├── doc/                      Challenge material (contains personal data: keep private)
├── docker-compose.yml        db (PostgreSQL 18), mailpit, back (:8000), front (:3000)
└── .github/workflows/ci.yml  Lint, types, migrations, tests, builds
```

API endpoints are versioned under `/api/v1`. Interactive docs are at `http://localhost:8000/docs` outside production. The data model is described in [doc/05-database-schema.md](doc/05-database-schema.md).

| Area | Endpoints | Access |
| --- | --- | --- |
| Health | `/health`, `/health/ready` | Open |
| Auth | `/auth/login`, `/auth/me`, `/auth/me/password`, `/auth/invitations/accept`, `/auth/invitations/join` | Login and invitation acceptance are open, the rest needs a JWT |
| Organizations | `/organizations`, members, invitations, document types | Members of the organization; creation and member management by platform admins |
| Fair modules | `/organizations/{id}/fairs`, then nested collections such as `/fairs/{id}/registrations`, `/fairs/{id}/shifts`, `/zones/{id}/stands`; each item at `/{resource}/{id}` | Members of the owning organization |
| Exhibitors | `/exhibitors`, `/exhibitors/lookup`, quality labels | Shared across organizations, visible through registrations |
| Files | Covers, logos, visuals, documents (`PUT` or `POST` to upload, `GET` to download) | Members of the owning organization |
| Public | `/public/fairs`, `/public/fairs/{slug}`, registration, partnership and booking forms, `/public/*/me` with the `X-Access-Token` header, `/public/surveys/{slug}` | Open, rate-limited, honeypot field `fax_number` |

Errors carry a stable snake_case code in `detail` (for example `not_found`, `registration_locked`); field errors use the FastAPI validation format, with the code in `type`.

Personal links sent by e-mail put the token in the URL fragment (`/{locale}/access/registration#token=...`), so it never reaches a server log. The page moves it into an httpOnly session cookie, removes it from the address bar, and the Next.js server sends it to the API in the `X-Access-Token` header.

Only the Next.js server calls the API (server components and server actions): the browser never sees the API address, the organizer's JWT (httpOnly `fl_session` cookie) or the link tokens. Because every call comes from the front end, it forwards the visitor's address in `X-Forwarded-For` so the API rate-limits visitors rather than the front end; the API trusts that header only from the front end (`FORWARDED_ALLOW_IPS`, set in `docker-compose.yml`). In production, the reverse proxy in front of Next.js must set `X-Forwarded-For` itself.

The interface is in French and Italian (`front/fierelink/lib/i18n/messages/`); Corsican pages fall back to French, key by key, until translations are added to `co.json`.

## Prerequisites

- Docker with Compose
- Node.js 22 and npm
- [uv](https://docs.astral.sh/uv/) (installs Python 3.13 itself)

## Setup

```bash
cp .env.example .env
```

Fill in `POSTGRES_PASSWORD` and `JWT_SECRET_KEY` (at least 32 characters):

```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

`.env` is git-ignored. Never commit it.

## Run everything with Docker

```bash
docker compose up --build
```

The API applies pending migrations on start-up. Ports are bound to `127.0.0.1` only.

## Local development

Database and mail catcher:

```bash
docker compose up -d db mailpit
```

Every e-mail sent by the API lands in Mailpit at `http://localhost:8025`; none leaves the machine.

API on `http://localhost:8000`, from `back/`:

```bash
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload
```

Admin commands, from `back/`:

```bash
uv run python -m app.cli create-admin --email you@example.com --full-name "Your Name"
uv run python -m app.cli seed-demo            # A Leva and its 2027 fair, public reference data only
uv run python -m app.cli purge-personal-data  # retention periods, to schedule once a day
uv run python -m app.cli send-shift-reminders  # e-mail volunteers the day before their shift, to schedule once a day
```

Uploaded files are stored in `back/uploads/` (git-ignored), or in the `uploads` volume with Docker.

Front on `http://localhost:3000`, from `front/fierelink/`, with the API running:

```bash
npm ci
npm run dev
```

The service worker (offline cache) is off under `npm run dev`. `npm run build` bundles `app/sw.ts` into `public/sw.js` (git-ignored) once the Next.js build is done; to try the installed app and offline mode locally, run `npm run build && npm start`.

The front end reaches the API at `API_URL` (default `http://127.0.0.1:8000`; `http://back:8000` in Docker). After changing the API, regenerate its TypeScript types with the API running:

```bash
npm run api:types
```

## Checks

Run before every commit, with the database and Mailpit up (`docker compose up -d db mailpit`):

```bash
npm run check
```

It runs ruff (lint and format), mypy (strict) and pytest on the back, then ESLint and TypeScript on the front. CI also builds the front and both Docker images.

Tests recreate and migrate a `<POSTGRES_DB>_test` database at each run and roll every test back; they read the e-mails sent through the Mailpit API.

### End-to-end tests (Playwright)

They drive a real browser through the stack: forms sent by server actions, the personal link read from the e-mail, document uploads, the survey (including the volunteer tablet going offline), an invitation then a login, and the organizer screens. Each screen visited is also scanned for WCAG 2.1 AA problems (axe). They type only fictitious data.

With the Docker stack up, the demo fair loaded (`seed-demo`) and a platform admin created, from `front/fierelink/`:

```bash
npx playwright install chromium   # once
E2E_ADMIN_EMAIL=admin@example.org E2E_ADMIN_PASSWORD='…' npm run e2e
```

`E2E_BASE_URL` (default `http://localhost:3000`) and `MAILPIT_URL` (default `http://127.0.0.1:8025`) point elsewhere if needed. Every test shares one IP address: raise `PUBLIC_FORM_RATE_LIMIT` for the API if the suite runs several times within an hour. CI runs them on a fresh database against the production build.

## Database migrations

1. Declare models on `app.db.base.Entity` (or `AnonymousEntity` for rows without timestamps) and export them from `app/models/__init__.py`, which `migrations/env.py` imports.
2. Generate a revision, then review it before committing:

   ```bash
   cd back
   uv run alembic revision --autogenerate -m "short description"
   uv run alembic upgrade head
   ```

CI runs `alembic check` and fails if models and migrations diverge.

## Online payment (Klarna)

Exhibitors, partners and visitors pay from their personal page: the "Pay" button opens Klarna's hosted payment page, so no bank detail ever reaches FiereLink. When Klarna calls back (`/api/payments/klarna` on the front, forwarded to the API), the API asks Klarna for the real status before recording anything: a forged notification changes nothing. The personal page checks again when the payer comes back.

Set `KLARNA_USERNAME` and `KLARNA_PASSWORD` (Klarna merchant portal) to turn it on; test with `KLARNA_API_URL=https://api.playground.klarna.com` first. Klarna only calls back over HTTPS: on a local machine, the payment is confirmed when the payer returns to their page. Cheques, transfers and cash are recorded by the organizers in the association's "Payments" tab.

## Writing assistant (optional)

Organizers get a first draft of an announcement, a call for volunteers, a grant summary or a social media post, from the public facts of the fair only (dates, places, programme). It is off until `AI_BASE_URL` is set, and works with any OpenAI-compatible server. The free option runs on the server itself, so no text leaves it: Ollama with a small model (`qwen2.5:3b`, about 4 GB of RAM; see the `ai` profile of `docker-compose.prod.yml`). Locally:

```bash
ollama pull qwen2.5:3b
# .env: AI_BASE_URL=http://localhost:11434/v1
```

## Production

`docker-compose.prod.yml` runs the whole platform on one server:

- **Caddy** is the only service reachable from outside. It gets and renews the HTTPS certificate for `DOMAIN` (Let's Encrypt), redirects HTTP to HTTPS, adds the security headers, and sets `X-Forwarded-For` to the visitor's address, replacing whatever the browser sent; Next.js passes it on to the API, which trusts it from Next.js only (`FORWARDED_ALLOW_IPS`).
- **scheduler** runs `purge-personal-data` once a day (GDPR retention periods); `docker compose -f docker-compose.prod.yml logs scheduler` shows what it erased.
- The database, the API and Next.js publish no port. There is no Mailpit: e-mails leave through the SMTP server set in `.env`.

1. Point the domain's DNS at the server, open ports 80 and 443.
2. Copy `.env.example` to `.env` and fill it in: `ENVIRONMENT=production`, a new `JWT_SECRET_KEY`, strong database password, real SMTP, `DOMAIN`, `ACME_EMAIL`, `CORS_ORIGINS=["https://<domain>"]`, and Klarna or the assistant if wanted. `.env` stays on the server, never in git.
3. Start, then create the first platform administrator:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   docker compose -f docker-compose.prod.yml exec back python -m app.cli create-admin --email you@example.org --full-name "Your Name"
   ```

4. Back up the `pgdata` and `uploads` volumes every day (for example `pg_dump` from the `db` container and a copy of the volume), and keep the backups encrypted: they hold personal data.

The API applies the database migrations at each start. CI builds and tests every change; deployment stays manual (no CD).
