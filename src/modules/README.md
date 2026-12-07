# Feature blocks

Chow Run is built from **blocks**, one folder per feature. Add a feature by adding a folder; remove one by deleting its folder (and its line in `src/db/schema.ts`).

```
src/
├─ app/          Next.js pages and API routes. THIN: read input, call a block, render.
├─ modules/      The blocks. All business logic lives here.
│  ├─ runs/      run titles, join codes, "Find it" maps hand-off
│  ├─ crew/      who's on a run (runner + crew)
│  ├─ orders/    what each person ordered
│  ├─ payments/  receipt split, runner tip, pay links (never touches money)
│  ├─ avatars/   identicons from random seeds (no photos, ever)
│  └─ auth/      optional accounts and magic links (v0.2)
├─ adapters/     Outside services (email, later push) behind small interfaces
├─ db/           Database connection + the list of every block's tables
├─ config/       Environment variables
└─ worker/       Background jobs, run as a separate process
```

## Rules for a block

1. **`index.ts` is the front door.** Other code imports `@/modules/payments`, never `@/modules/payments/split.ts`. What's not exported from `index.ts` is private and can change freely.
2. **`schema.ts` holds the block's tables.** Only `src/db/schema.ts` and other blocks' `schema.ts` files (for foreign keys) import it.
3. **Pure logic stays pure.** Maths, formatting and link-building are plain functions with no database or network access, so they're easy to test and reuse.
4. **No provider names inside blocks.** A block that sends email asks `src/adapters/email` for a sender. It never imports an AWS SDK directly. Swapping SES for something else touches only the adapter.
5. **Tests sit next to the code** as `*.test.ts`, using Node's built-in test runner (`npm test`). No test framework to install.
6. **Imports between files use the `.ts` extension** (`./split.ts`), so Node can run the tests directly without a build step.

## Why this shape

- Small today: one app, one container, one database.
- Ready to grow: if a block ever needs to scale on its own (notifications is the likely first), its folder already has clean edges and can move into its own service, NestJS or otherwise, without a rewrite.
