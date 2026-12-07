# chow-run
This is to help those taking orders for the squad and not mess it up. 

See [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md) for the plan.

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

The code is organised as feature blocks; see [src/modules/README.md](src/modules/README.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Deploying

One Lightsail server, HTTPS and backups included: see [docs/DEPLOY.md](docs/DEPLOY.md).

## License

Chow Run is free software licensed under the [GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a service, you must make your source code available to its users.
