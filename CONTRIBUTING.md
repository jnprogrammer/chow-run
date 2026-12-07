# Contributing to Chow Run

Thanks for helping. Chow Run is used by service members, so **privacy and OPSEC come first**. Read section 5 of [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md) before adding anything that stores data.

## Run it locally

You need Node.js 22.18+ and Docker.

```bash
cp .env.example .env.local
docker compose up -d db      # Postgres on localhost:5432
npm install
npm run db:generate          # create SQL migrations from the schema
npm run db:migrate           # apply them
npm run dev                  # http://localhost:3420
```

Or run everything in containers: `docker compose up --build`.

## Before you open a pull request

```bash
npm run check                # typecheck + unit tests
npm run e2e                  # simulated crew run in real browsers (database up and migrated)
```

The first time you run `npm run e2e`, install the browser with `npx playwright install chromium`.

## How the code is organised

See [src/modules/README.md](src/modules/README.md). In short: one folder per feature, pages stay thin, and outside services sit behind adapters.

## Hard rules

- No photo uploads, location data, unit names, ranks or base names. Ever.
- Never commit secrets. Use `.env.local` and GitHub Secrets.
- Chow Run never moves money. Payments are links and tracking only.
- Count orders, never people, in anything the user reads ("3 orders still open").

## License

By contributing, you agree your contributions are licensed under the [AGPL-3.0](LICENSE).
