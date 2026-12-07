# Chow Run

**Get the crew's order right.** An open-source web app for service members doing a group food run: one person (the *runner*) picks up for everyone (the *crew*), gets every order right, and gets paid back.

Open it from a link in the group chat. No install and no account needed to order.

## What it does

- **Start a run** at a restaurant with a cutoff; share a 6-character code or link.
- **The crew orders** from their own phones, with notes and a backup choice ("if no McFlurry, a sundae"); editable until the cutoff.
- **The runner's board** groups everything ("3× #2 combo, 1 no pickles") and has a big-text *read it to the cashier* mode.
- **Payments without touching money:** pay first (default) or after; Venmo, Cash App and PayPal buttons with the amount filled in, Zelle copy, or cash. Private runner tips. The receipt is split by what each person actually got, exact to the cent; small differences settle as top-ups or refunds.
- **When things go wrong:** swapped or missing items, nudges, pay-first for some people, decline someone on a run, and one appeal with a pre-tip.
- **Optional accounts** (email sign-in link): squads with invite links, "My usual", allergies the runner sees, order history.
- **Alerts:** a squad run started, cutoff in 10 minutes, food's here.

## Built for OPSEC

No location (the browser is told to block it), no photos, no unit, rank or base names, no trackers. Runs are just *restaurant + date* and are deleted after 30 days. Push alerts are sent empty, so message content never passes through Apple's or Google's servers. See the in-app privacy page and [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md).

## Quick start

```bash
cp .env.example .env.local
docker compose up -d db
npm install
npm run db:migrate # create the tables
npm run dev        # http://localhost:3000
npm run check      # typecheck + unit tests
npm run e2e        # simulated crew run in real browsers
```

The code is organised as feature blocks; see [src/modules/README.md](src/modules/README.md) and [CONTRIBUTING.md](CONTRIBUTING.md). For background jobs (cutoff reminders, auto-lock, data cleanup) run `npm run worker` alongside; for push alerts, `npm run push:keys >> .env.local`.

## Try it with your squad

Run it from your laptop on your own Wi-Fi and do a real chow run: [docs/FIELD_TEST.md](docs/FIELD_TEST.md).

## Deploying

One Lightsail server, HTTPS and backups included: see [docs/DEPLOY.md](docs/DEPLOY.md).

## License

Chow Run is free software licensed under the [GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a service, you must make your source code available to its users.
