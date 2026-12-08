# Chow Run: context for Claude

Chow Run is an open-source (AGPL-3.0) web app that helps a military squad coordinate group food orders, so the person picking up the food (the **runner**) gets every order right and gets paid back.

- Full design: [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md). It's the source of truth; read the relevant section before building a feature.
- Code rules: [src/modules/README.md](src/modules/README.md).
- **Current task:** the next milestone in the plan's roadmap (section 11). M1 brief: [docs/milestones/M1.md](docs/milestones/M1.md).

## Status

- **M0 done** (merged in PR #1): Next.js 16 scaffold, feature blocks, Drizzle schema, Docker, CI.
- **M1 built:** start a run, join as crew, add/edit orders, runner's live board, lock, read-it-to-the-cashier, Playwright simulated-crew test in CI. Still to do before M1 counts as done: a real squad completes a real chow run. See the brief's status section.
- **M2 built:** pay-first (default) and pay-after runs, runner pay handles, runner tips, "I sent it" / "Got it", cash, dropping unpaid orders at the cutoff, marking items got / swapped / out, the receipt, settling top-ups and refunds, closing the run. Simulated crew test covers a full paid run.
- **Accounts built:** optional magic-link sign-in (in-house; `auth` block), profile, delete account, saved pay handles, squads with invite links (`squads` block), squad runs on the home screen, "My usual" and preferences (`usuals` block), order history. Locally, sign-in links are printed in the `npm run dev` terminal; CI uses `EMAIL_ADAPTER=outbox`.
- **Conflict handling built:** nudges (one a day, private), pay-after runs with pay-first for guests or specific people, runner-only payment-history warnings (squad runs, 7–60 days, clears on payment), decline per run (no bans), one appeal per run with a pre-tip. Pure rules in `runs/conflict-rules.ts`; reading a run lives in `runs/view-service.ts`.
- **Alerts and worker built:** `notify` block stores alerts and wakes browsers with empty Web Push "tickles" (VAPID signed with node:crypto, `src/adapters/push`); the service worker (`public/sw.js`) fetches the message from `/api/notifications`. Alerts: squad run started, cutoff in 10 min, food's here, nudge, appeal. Worker (`src/worker`, `npm run worker`) auto-locks, sends cutoff reminders and purges expired data under a Postgres advisory lock. `npm run push:keys` makes VAPID keys.
- **Go-live kit built:** `deploy/` (Compose for one Lightsail server: Caddy HTTPS, app, worker, Postgres, one-shot migrate; `setup.sh`, `update.sh`, `backup.sh` to S3), images published to GHCR by `.github/workflows/images.yml`, SES email via hand-rolled SigV4 (`src/adapters/aws`), production migrator (`src/db/migrate.ts`), security headers in `next.config.ts`, `/privacy`. Steps for the AWS side: `docs/DEPLOY.md`.
- **Quality pass done:** phone screenshot tour (`e2e/tour.spec.ts`, printed into the CI log by `scripts/print-tour.mjs`), fixes, `npm run field` + `docs/FIELD_TEST.md` for a Wi-Fi field test.
- **Squad menus built:** `menus` block remembers what a squad orders at each restaurant (with last price) and offers tap-to-fill quick picks on that squad's runs.
- **Regular runs built:** `schedules` block (pure `index.ts`, DB in `server.ts`, worker job in `jobs.ts`). Squad admins set restaurant + days + time (saved in UTC, no time zone stored); the worker asks the squad "anyone running?" with a pre-filled Start a run link.
- **Squad stats built:** on the squad page, "How the squad eats": last 30 days of runs and orders, runs per runner (`runs/stats.ts`, `squadStats`), most-ordered items from the squad menu (`topSquadItems`).
- **Next:** a real squad field test (`docs/FIELD_TEST.md`), then the maintainer runs `docs/DEPLOY.md`.
- **No new npm packages can be added from the cloud session** (no network for installs; `npm ci` needs the lockfile to match). Prefer node built-ins, or add packages from the Mac and commit `package-lock.json`.

## Hard rules (never break these)

1. **OPSEC:** no photo uploads, no location data, no location permission prompts, no embedded maps or places lookups, no unit names, ranks or base names. Runs are identified by restaurant + date only (or a runner-chosen nickname).
2. **Chow Run never touches money.** No escrow, no card or bank details. Payments are hand-off links (Venmo / Cash App / PayPal, Zelle copy) plus tracking.
3. **Avatars are identicons from random seeds**, never from a name or email.
4. **Dignity in wording:** count orders, never people ("3 orders still open"). Never call people heads, plates, mouths or "the hungry."
5. **Privacy between crew members:** runner tips, payment status and payment-history warnings are visible only to the person concerned and the runner.
6. **Never commit secrets.** Config comes from env vars (`src/config/env.ts`); `.env.local` is git-ignored.

## Vocabulary

| Term | Meaning |
|---|---|
| Run | One trip to one restaurant |
| Runner | The person picking up the food |
| The crew | Everyone with an order on a run, runner included |
| Orders | What gets counted |
| Squad | A standing group that does runs together (v0.2) |

Roles belong to a run, not to a person: the same user can be running one run and crew on another.

## Architecture

- **Modular monolith:** one Next.js app (App Router) that serves pages and API, shipped as one Docker image (`output: "standalone"`). Same image runs on Lightsail now, ECS or Kubernetes later. Keep the app stateless.
- **Feature blocks** in `src/modules/<feature>/`: business logic lives there. `index.ts` is the only public entry point; `schema.ts` holds that block's tables and is re-exported from `src/db/schema.ts`.
- **Pages and route handlers are thin:** parse input, call a block, render.
- **Outside services go behind adapters** in `src/adapters/` (email, push). Blocks never import a provider SDK.
- **Database:** PostgreSQL via Drizzle ORM. Money is always integer cents.
- **Background jobs** go in `src/worker/` (separate process, plain Node; anything it imports must avoid `.tsx` files).

## Code conventions

- TypeScript strict, `erasableSyntaxOnly` (no enums, no parameter properties) so Node can run `.ts` directly.
- Relative imports inside `src/modules` use the `.ts` extension (`./split.ts`). Pages may import blocks via `@/modules/<name>`.
- Unit tests live next to code as `*.test.ts` and use `node:test` + `node:assert/strict`. No test framework.
- Pure logic stays pure (no DB or network) so it's easy to test.
- Client components import only **types** from `runs`, `crew` and `orders` (they contain database code). `payments` is pure; its database code is in `payments/server.ts`. See rule 8 in `src/modules/README.md`.
- A CI step fails if `schema.ts` files and `drizzle/` migrations disagree.
- Schema change? Edit the block's `schema.ts`, run `npm run db:generate`, and commit the new file in `drizzle/`.

## Commands

```bash
npm run dev           # http://localhost:3000
npm run check         # typecheck + unit tests (run before every commit)
npm run e2e           # Playwright simulated crew (needs the database up and migrated)
npm run build
npm run db:generate   # SQL migrations from the schema
npm run db:migrate
npm run db:migrate:prod # the production migrator (used by CI and deploy)
docker compose up -d db
```

## Local dev notes

- On the maintainer's Mac, port 5432 is already taken, so the local database runs on **5433** (`DATABASE_URL=...@localhost:5433/chowrun` in `.env.local`, and `"5433:5432"` in `docker-compose.yml`). Don't commit a local-only port change; if it should become the default, change both files and `.env.example` together.
- Commit `package-lock.json` after dependency changes.

## Workflow

- Work on a branch, open a pull request, and let CI (typecheck, tests, build) pass before merging.
- Keep `docs/PROJECT_PLAN.md` in sync when a design decision changes.
