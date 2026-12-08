# Chow Run — Project Plan

> An open-source web app that helps a squad coordinate group food orders so the person doing the chow run gets every order right, and gets paid back.

Status: M1 built (guest runs) · Last updated: 2026-12-07

---

## 1. The problem

Someone volunteers (or gets voluntold) to grab food for the squad. Orders come in by text, by shouting across the bay, and by "same as last time." Something always ends up wrong, and the runner is often left chasing people for money.

**Design rule #1:** everyone using this has something else pulling their attention. Every core action should take one or two taps, with no install and no required login.

## 2. Vocabulary

People talk about the app in conversation, and that's how it spreads, so the words have to sound natural out loud. They should also never make anyone feel like a thing. **Words for people describe belonging. Only orders get counted.**

| Term | Meaning | Say it like |
|---|---|---|
| **Run** | One trip to one restaurant | "Who's on the McDonald's run?" |
| **Runner** | The person picking up the food | "I'm running tonight." |
| **The crew** | Everyone with an order on a run, runner included | "You on the crew for this one?" |
| **Orders** | What gets counted, totalled and checked off. One order is everything one crew member asked for on a run | "I've got fifteen orders." |
| **Squad** | A standing group that does runs together (v0.2) | "Start a run for the squad." |

Rules for interface copy:
- Count orders, never people: "3 orders still open," not "3 people haven't ordered."
- Address the crew warmly: "Welcome to the crew," "The crew's all in."
- Avoid labels that turn people into objects or a headcount, such as "heads," "plates," "mouths," or "the hungry."
- These words are a starting point and will be revisited as real crews use the app.

## 3. Users

| Role | What they need |
|---|---|
| **Runner** | Start a run fast, see one clean consolidated list, know who's paid |
| **Crew** | Add or edit their order in seconds, reorder "my usual," know what they owe |
| **Squad admin** | Keep a standing squad roster, manage who's in it |

## 4. Features

### MVP (v0.1): useful from day one
- **Create a run:** pick a restaurant (free text is fine), set a cutoff time, and get a short link plus a 6-character code to drop in the group chat. The run's title defaults to **restaurant + date** (e.g. "McDonald's · Oct 31"). The runner can rename it (see OPSEC below).
- **Join the crew without an account:** tap the link, type a name (a nickname is fine), add your order. A cookie remembers you, so you can come back and edit until the cutoff.
- **Order entry:** item, size/options, notes ("no onions"), price (optional, entered by the orderer or the runner).
- **Runner view:**
  - consolidated list grouped by item (e.g. "3× #2 combo, 1 with no pickles")
  - per-person breakdown
  - "read-it-to-the-cashier" mode: big text, one item at a time
- **"Find it" button:** tap the restaurant name on a run to open the phone's own maps app, searching for that name. The maps app handles directions as usual. Chow Run hands off and steps out of the way (details in OPSEC below).
- **Lock the run** at the cutoff so orders stop changing while the runner is at the counter.
- **Payments:** automatic per-person shares, one-tap pay buttons, an optional private tip for the runner, and sent/confirmed tracking. See *Payments* below.
- **Installable PWA:** add to home screen so it feels like an app.

### Home screen: roles belong to runs, not to people
There's no "runner mode" or "crew mode" to choose at login. The home screen has:
- Two big buttons: **Start a run** and **Join a run** (enter a code or open a shared link).
- **Your active runs** underneath, each tagged *Running* or *Crew*, so someone can be the runner on the McDonald's run and crew on someone else's Chipotle run at the same time.

### The runner's flow
Four stages, matching the run's status (`open → locked → picked_up → closed`):

1. **Start the run**
   - Restaurant name, or a nickname for a one-of-a-kind local place.
   - Cutoff time with quick picks (15 / 30 / 45 min) or a custom time.
   - Payment methods they accept (saved handles pre-filled for account holders).
   - **Pay-first** (the default) or **pay-after** for a crew they trust. In pay-after runs they can still require guests or specific people to pay first.
   - Estimated tax rate, remembered for next time, so up-front estimates are close.
   - Then one tap opens the phone's share sheet with the link and the 6-character code for the group chat.

2. **Live board** (run is *open*)
   - Orders appear as they come in: "8 orders · cutoff in 12 min."
   - Each order shows whether it's paid (**sent / confirmed**), so the runner knows before spending a cent. At the cutoff, unpaid orders are flagged and the runner chooses: **wait**, **drop them**, or **go anyway**.
   - New joiners with a payment warning show **Let in / Pay first / Decline**, and any **appeals** appear here to accept.
   - Extend the cutoff, or **lock early** when everyone's in.

3. **At the counter** (run is *locked*)
   - One consolidated checklist grouped by item ("3× #2 combo, 1 no pickles"), with backup choices shown inline.
   - **Read-it-to-the-cashier mode:** big text, one item at a time, and the screen stays awake.
   - Tick each item **got / substituted / unavailable**. "Find it" sits on the run title if they need directions.

4. **Settle up** (run is *picked up*)
   - Enter subtotal, tax and any restaurant tip from the receipt. Real shares are calculated instantly and compared with what each person prepaid.
   - Small differences show as **top-ups** (crew owes a bit more) or **refunds** (runner owes a bit back). See *Settling the difference* below.
   - In pay-after runs: the payment tracker (**owed → sent → confirmed**), a private **nudge**, and **Got it** to confirm.
   - **Close the run** once everyone's settled (or leave it open for stragglers; it auto-expires).

### The crew's flow

1. **Join:** tap the link in the group chat (or type the code) and land straight on the run: "McDonald's · Oct 31 · cutoff in 20 min." Guests type a name; an avatar is generated.
2. **Order:** signed-in members can tap **My usual** to fill in their order in one tap. Everyone else types items with options, notes and a price from the menu board, plus an optional **backup choice**.
3. **Tip and pay (pay-first runs):** a running total shows items + estimated tax. Add an optional runner tip ($1 / $2 / $5 / custom, default $0), then tap the runner's pay button and **I sent it**. Done; the food comes to them.
4. **Edit until the cutoff:** changes after paying show the new estimate, and the difference is settled after the receipt.
5. **After pickup:** a heads-up about any substitutions or unavailable items, then the final settle-up: usually nothing, sometimes a small top-up or a refund coming back.

### v0.2: accounts and squads
- **Magic-link sign-in (optional):** email link, no passwords. Anonymous orders can be claimed into an account afterwards.
- **Standing squads:** a persistent roster with an invite link.
- **My usual:** a saved order per restaurant, reordered in one tap.
- **Preferences:** allergies, "avoid" items, and default substitutions, shown to the runner on the order.
- **Order history:** "what did I get last time?"
- **Notifications:** Web Push for "run started," "cutoff in 10 min," "food's here," and "you owe $X." No SMS cost.

### v0.3 and later
- ✅ Saved restaurant menus with prices: built automatically from what the squad orders on squad runs, offered as tap-to-fill quick picks.
- Multiple runners or multiple restaurants per run.
- ✅ Recurring runs ("Taco Tuesday"): a squad admin sets regular runs (restaurant, days, time). At that time the squad gets asked "anyone running?" with a link that opens Start a run filled in. Nobody is signed up to run, and no alert goes out if a squad run at that place already started. Times are saved in UTC (the phone converts), so no time zone is stored; a clock change moves the alert by an hour until someone edits it.
- ✅ Basic stats (most popular items, who runs the most): on the squad page. Runs, orders and runs per runner cover the last 30 days (runs are deleted after that); most-ordered items come from the squad menu. Counts runs and orders, never people, and nothing about money.

### Non-goals (for now)
- Processing payments.
- Ordering through restaurant or delivery APIs.
- Native iOS/Android apps (the PWA covers this).

## 5. OPSEC and privacy

This is built for service members, so collect as little as possible.

- Don't ask for or store unit names, locations, ranks, or base names. A squad is just a name its members choose.
- **Runs are identified by restaurant + date only.** No address, map, GPS or "near me" lookup. "McDonald's · Oct 31" means nothing to an outsider, but everyone on the crew already knows the real context, so the app never needs to store it.
- For a local, one-of-a-kind restaurant whose name alone gives away the town, the runner can give the run a **nickname** instead (e.g. "Taco spot · Oct 31"). The runner decides how much to reveal.
- Restaurant names are free text. There's no lookup against a places database, which would tie a run to a real location.
- **Navigation is a one-way handoff.** The "Find it" button opens the phone's maps app with a search for the restaurant *name only*:
  - iPhone: `https://maps.apple.com/?q=<name>`
  - Android: `geo:0,0?q=<name>` (opens the default maps app)
  - Fallback: `https://www.google.com/maps/search/?api=1&query=<name>`

  The phone's maps app works out what's nearby on its own. Chow Run never asks for location permission, never embeds a map or maps SDK, and never learns where anyone is or goes. Many runners already know where they're going, so the button is optional.
- If a run is nicknamed and the restaurant name is left blank, the "Find it" button is hidden. The runner already knows where they're going.
- Be honest in the privacy page: Apple or Google Maps may record the search on the soldier's own phone, as with any maps search. Chow Run stores none of it.
- Orders aren't checked against a menu. Crews coordinate themselves ("it's a McDonald's run, order McDonald's"), which keeps the app simple and leaves no location trail.
- Don't require a `.mil` address. Personal email works.
- **No photos, ever.** Profile pictures are a real risk: uniform photos can show name tapes, rank, unit patches or recognisable places, and image files can carry hidden GPS data. A leaked squad would hand over a roster of faces. So there are no photo uploads anywhere in the app.
- **Generated avatars instead (identicons):** each person gets a symmetric pattern of coloured blocks, like GitHub's default avatars.
  - Drawn as a tiny SVG **in the browser**, with no server work, no image storage and no cost.
  - Generated from a **random seed**, never from a name or email, so an icon can't be traced back to a person.
  - A **Reroll** button picks a new random seed until the person likes their icon. Only the seed (a short random string) is saved.
  - Initials are shown alongside, so the crew can still tell who's who at a glance.
  - Use a small, well-maintained, permissively licensed library (e.g. Jdenticon or DiceBear's identicon style; check the license of the specific style), or write our own ~50-line generator to avoid a dependency.
- Runs auto-expire. Purge detailed run data after a set period (e.g. 30 days), keeping only what's needed for "my usual."
- No third-party analytics or ad trackers. If analytics are added, use self-hosted, cookieless tools.
- Publish a plain-language privacy page.

## 6. Payments

**Rule #1: Chow Run never touches money.** It does the maths, hands off to the payment app the crew already uses, and tracks who's settled. That keeps the project clear of payment licensing, fees, fraud liability and storing financial data.

### Pay-first by default
The runner is fronting the whole bill at the counter, and the restaurant won't split it. So by default **the crew pays before the runner leaves**.

1. **Estimate:** each item has a price from the menu board, and the runner sets an estimated tax rate (remembered; default 8%). Up-front amount = items + estimated tax + the person's runner tip.
2. **Prepay:** each person pays that amount with the runner's pay buttons before the cutoff and taps **I sent it**; the runner confirms.
3. **Receipt:** after pickup, the runner enters **subtotal, tax**, and any **restaurant tip**. The whole receipt total is split **in proportion to what each person actually got** (unavailable items count as zero, swaps use their new price), rounded with the largest-remainder method so shares add up to the receipt exactly. If menu prices were a little off, the difference is spread fairly the same way.
4. **Settle the difference** (below).

**Pay-after** is a per-run option for crews that trust each other: nobody prepays, and everyone pays their real share after the receipt.

**No escrow.** Holding money until the food arrives would make Chow Run a money transmitter (licences, banking partners, fees, fraud liability). Prepaying straight to the runner gets the same protection without the app ever holding funds.

### Settling the difference
- The app compares **what each person prepaid** with **their real share + tip** and shows the gap.
- **Top-up:** if they owe a little more, they get a pay button for exactly that amount.
- **Refund:** if the runner owes them, the runner sees "Refund $0.43 to JR" with a button for that person's payment app (or "hand back in cash").
- **Waiving is a choice, never automatic:** the runner can tap "don't worry about it" on a top-up owed *to them*, and a crew member can tap "keep it" on a refund owed *to them*. Nobody's money is rounded away without their say-so.
- Unavailable items are refunded the same way; substitutions adjust the share up or down.

### Runner tip ("thanks for running")
- A separate line from any restaurant tip, chosen by each person on their own.
- Quick buttons ($1 / $2 / $5) plus a custom amount. **Defaults to $0.** Nobody is nudged or reminded.
- **Private:** only the person tipping and the runner see the amount. The crew never sees who tipped what.
- The runner's own share has no runner tip.

### Paying the runner
The runner saves the payment handles they accept, and the crew sees a button for each:

| Method | How it works | One tap? |
|---|---|---|
| **Venmo** | `https://venmo.com/<user>?txn=pay&amount=<x>&note=<run title>`. Opens Venmo with the amount and note filled in | Yes |
| **Cash App** | `https://cash.app/$<cashtag>/<x>`. Opens Cash App with the amount filled in (no note) | Yes |
| **PayPal** | `https://paypal.me/<user>/<x>`. Opens PayPal with the amount filled in | Yes |
| **Zelle** | No public link format, and Zelle has no standalone app any more; it lives inside each bank's app. Chow Run shows the runner's Zelle email/phone and the amount with **Copy** buttons, and the person sends it from their bank app | No (copy + 2 taps) |
| **Cash** | Hand it over; the runner marks it received | — |

Payment link formats belong to those companies and can change. Keep them in one small module (`src/modules/payments/links.ts`) with tests, so a format change is a one-line fix.

### Tracking
- Status per person: **owed → sent → confirmed**. The crew member taps "I sent it"; the runner taps "Got it" to confirm. The runner can also mark cash directly.
- The runner sees everyone's status; each crew member sees only their own. No public "who still owes" list.
- Nothing is verified with Venmo, Cash App or banks. It's an honour system between people who know each other, and the app doesn't need anyone's financial accounts.

### When things go wrong

**Wrong or missing items**
- When ordering, a crew member can add a **backup choice** ("if no McFlurry, get a sundae") so the runner isn't stuck guessing at the counter.
- At pickup, the runner taps any item and marks it **got / substituted / unavailable**. Substitutions take a short note and an optional new price.
- That person's share **recalculates automatically**, and they get a heads-up that something changed before they pay.

**Late or missing payments**
- **Nudge:** the runner can send one friendly, private reminder ("Your share for McDonald's · Oct 31 is $12.40"). No public lists, no shaming, and limited to one nudge per day.
- **Pay-first is the default,** so most of this only matters in **pay-after** runs. There, the runner can still require pay-first for specific people or for all guests.
- Guests have no history, so runners can set **"pay first for guests"** on a pay-after run to close that gap.

**Payment history warning (runners only)**
For a crew member who repeatedly doesn't pay, runners get a heads-up when that person joins one of their runs:
- **Facts, not labels:** "2 unpaid runs in the last 60 days." Never words like "deadbeat."
- **Who sees it:** only the runner of that run, and only within the same squad. The crew never sees it.
- **What counts:** a share still owed 7 days after the run closed. It **clears as soon as they pay**, and anything older than 60 days drops off.
- **Runner's choice:** *let them in*, *require pay-first*, or *decline them on this run*.
- **Declining is per run, not a ban.** It applies only to that runner's current run. The person can still join other runs and other runners, and the app never blocks anyone from Chow Run. Pay-first is shown as the suggested middle option.
- **A dignified message:** a declined person sees a neutral note ("The runner isn't taking your order on this run"). It never mentions their payment history, and the rest of the crew isn't told.
- A runner can decline anyone on their run, not only people with a warning. It's their time and money.

**Appeal with a pre-tip (one per run)**
A declined person gets one chance to make their case on that run:
- They offer to **pay their whole order up front**, can add an optional **pre-tip** for the runner, and can write a short note (up to 140 characters), e.g. "Paying up front + $3 for your trouble."
- **One appeal per run.** The appeal button disappears after it's sent, so nobody can pester the runner.
- The runner sees the order, the up-front amount, the pre-tip and the note, and taps **Accept** or simply ignores it. Ignored appeals expire quietly when the run locks; the person isn't notified of a "no."
- **Nothing is paid until the runner accepts.** If accepted, the order joins as **pay-first**: the person pays the estimate plus pre-tip with the usual pay buttons, and the runner confirms before heading out. Any difference after the receipt is settled as normal.
- The pre-tip is private, like any runner tip: only the person and the runner see it.
- Chow Run still never moves money. An appeal is an offer, not a charge.

### Privacy
- Payment handles are shown only to the crew on runs where that person is the runner.
- No card numbers, bank details or account logins are ever collected.

## 7. Data model (first pass)

```
users            id, email (nullable), display_name, avatar_seed, created_at
squads           id, name, invite_code, created_by, created_at
squad_members    squad_id, user_id, role (admin|member), joined_at

restaurants      id, squad_id (nullable = global), name, notes
menu_items       id, restaurant_id, name, base_price, options_json   -- v0.3

runs             id, squad_id (nullable), runner_id, restaurant_id | restaurant_name,
                 title (default "<restaurant> · <date>", editable),
                 short_code, status (open|locked|picked_up|closed),
                 pay_mode (pay_first|pay_after), est_tax_bps,
                 cutoff_at, tax_cents, tip_cents, created_at, expires_at

crew_members     id, run_id, user_id (nullable), guest_name, guest_avatar_seed, guest_token_hash
order_items      id, crew_member_id, item_name, options, notes, qty, price_cents,
                 backup_choice, pickup_status (pending|got|substituted|unavailable),
                 substitute_note

payments         id, run_id, crew_member_id, prepaid_cents, share_cents, runner_tip_cents,
                 settlement (none|top_up|refund|settled|waived),
                 status (owed|sent|confirmed), method (venmo|cashapp|paypal|zelle|cash),
                 pay_first (bool), last_nudged_at, sent_at, confirmed_at
                 -- crew_members also gets: status (joined|declined|appealed),
                 --   appeal_note, appeal_tip_cents, appealed_at, appeal_status (pending|accepted|expired)
payment_handles  id, user_id | run_id (guest runner), method, handle

usuals           id, user_id, restaurant_id, items_json
preferences      id, user_id, kind (allergy|avoid|substitute), value
magic_links      id, email, token_hash, expires_at, used_at
sessions         id, user_id, token_hash, expires_at
push_subs        id, user_id, endpoint, keys_json
```

Notes:
- All money is stored as **integer cents**.
- `crew_members` lets guests and account holders join a run the same way, which makes "claim my guest orders" a simple update.
- Tax and restaurant tip are split in proportion to each person's items, rounded with the largest-remainder method so shares always match the receipt. Runner tips are stored separately and shown only to the tipper and the runner.

## 8. Architecture: start small, stay modular, scale later

### Guiding principles
1. **One deployable at first** (a *modular monolith*): a single **Next.js** app that serves both the pages and the API, with clear internal modules (`auth`, `squads`, `runs`, `orders`, `payments`, `notifications`). Business logic lives in plain TypeScript modules, not inside page or route files, so any module, or the whole API, can be split into its own service later. Don't split before there's a reason to.
2. **Containers from day one.** If it runs in Docker, it can run on a $5 server, ECS, or Kubernetes without a rewrite. This is what keeps the Kubernetes path open.
3. **Stateless app servers** (12-factor): config comes from env vars, sessions live in the database, and nothing important stays on local disk. You can then run 1 copy or 50.
4. **Postgres** as the single source of truth. It's relational data, and Postgres runs anywhere from a container to RDS or Aurora.
5. **Infrastructure as code** (OpenTofu/Terraform) once you leave the single-server stage.

### Suggested stack

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** everywhere | One language front and back, and easiest for open-source contributors |
| App framework | **Next.js** (App Router), set up as a **PWA** | Pages and API in one project and one deploy. Installable, works on any phone |
| Container build | Next.js `output: "standalone"` | Produces a small, self-contained Node server image |
| Auth | **Magic links built in-house** (single-use link + session cookie, only hashes stored) | Fewer moving parts than an auth library; the verify page needs a tap so email scanners can't use up the link. Guests use a signed cookie per run |
| Background jobs | **A small worker loop** (`src/worker`) under a Postgres advisory lock: auto-lock, cutoff reminders, data purge | No queue library needed yet; safe with several copies. pg-boss can come in if jobs need retries |
| DB access | **Drizzle ORM** + SQL migrations | Typed, lightweight, migrations live in the repo |
| Database | **PostgreSQL** | Portable from a container to RDS/Aurora |
| Realtime | Short polling first, then **Server-Sent Events** from a route handler | Live order updates without WebSocket infrastructure |
| Email | **Amazon SES** | Very cheap per email, used for magic links |
| Push | **Web Push (VAPID) with empty "tickle" pushes**; the phone fetches the message from Chow Run | Free, no SMS costs, no extra packages, and message content never passes through Apple's or Google's push servers |
| Reverse proxy / TLS | **Caddy** | Automatic HTTPS, one config file |
| CI/CD | **GitHub Actions** → container image in **GHCR or ECR** | Free for public repos |
| Local dev | `docker compose up` | Contributors are running in one command |

**Considered and deferred: NestJS.** It's a strong backend framework, but adding it now means two servers, two sets of conventions and more boilerplate. Next.js route handlers cover the API for now. If the API is ever split out to scale separately, NestJS is a good home for it, and the `src/modules/` code moves over as-is.

### Growth path

**Stage 0: launch (~$5–12/month)**
- One **Amazon Lightsail** Linux instance running Docker Compose: Caddy + Next.js app + worker + Postgres.
- Nightly `pg_dump` to S3, plus Lightsail automatic snapshots.
- Lightsail Linux bundles start around $5, $7 and $12/month, and AWS has offered the first months free on these plans. Check current pricing before you launch.

**Stage 1: real traffic (~$40–80/month)**
- Move Postgres to **RDS** (managed backups, failover).
- Run the Next.js app on **ECS Fargate** behind an Application Load Balancer, 2+ tasks, plus 1 worker task.
- **CloudFront** in front to cache static assets.
- Same container image as Stage 0, just a different place to run it.

**Stage 2: it went viral (Kubernetes)**
- **EKS**, with the same image deployed via Helm chart or Kustomize.
- Horizontal Pod Autoscaler on the app, **Aurora PostgreSQL** + read replicas, **ElastiCache (Redis)** for SSE fan-out and rate limiting.
- Split out a module only once it's clearly the bottleneck. Notifications is the likely first candidate. If the API needs to scale separately from the pages, move it into its own service; the modules are already separate, so that's a move, not a rewrite.
- EKS charges a monthly fee for the control plane before you run anything, which is why it's the last step rather than the first.

What makes this work: **the app never knows where it's running.** Keep it stateless and configured by env vars, ship it as one image with health checks (`/healthz`, `/readyz`), and each stage is just a hosting change.

## 9. Repo layout

```
chow-run/
├─ src/
│  ├─ app/            # Next.js pages + API routes (thin: call into modules)
│  ├─ modules/        # feature blocks: runs, crew, orders, payments, avatars, auth
│  ├─ adapters/       # outside services behind interfaces (email; later push)
│  ├─ db/             # connection + every block's tables for migrations
│  ├─ config/         # environment variables
│  └─ worker/         # background jobs (separate process)
├─ public/            # PWA icon
├─ drizzle/           # generated SQL migrations
├─ infra/             # later: OpenTofu (Stage 1), Helm/Kustomize (Stage 2)
├─ docs/PROJECT_PLAN.md
├─ Dockerfile, docker-compose.yml
├─ .github/workflows/ci.yml
├─ LICENSE, CONTRIBUTING.md, README.md
```

Block rules live in `src/modules/README.md`.

## 10. Testing

Two layers, cheapest first.

### 1. Unit tests (now)
Pure logic in each block (receipt split, pay links, identicons, titles, join codes), using Node's built-in test runner. Fast; runs in CI on every push.

### 2. Simulated crew runs (from M1)
Scripted bots act out a whole chow run end to end with **Playwright**, each in its own browser session (like separate phones):
1. The **runner** creates a run and gets the join code.
2. Several **crew** bots join with the code, pick names and avatars, and place orders. One edits an order, one joins late.
3. The runner locks the run, checks the consolidated list, and enters the receipt.
4. Crew bots add runner tips, tap a pay button, and mark "I sent it"; the runner confirms.
5. The test checks that the totals match the receipt to the cent, that each tip is visible only to the tipper and the runner, and that nobody sees another person's payment status.

Runs in GitHub Actions on every push against a throwaway Postgres. Deterministic and free.

Also checks OPSEC rules automatically, e.g. no request ever asks for location permission and no image upload exists.

### Future idea (not planned): AI persona testing
Someday, AI agents with personas (an indecisive orderer, someone typo-prone, a late joiner) could drive the app to find confusing screens that scripts miss. Noted for later only; no work is planned on it.

## 11. Roadmap

| Milestone | Scope | Done when |
|---|---|---|
| **M0: scaffolding** ✅ | Next.js project, Docker Compose, CI, lint/test, license | `docker compose up` shows a hello page |
| **M1: guest runs** ✅ built | Create run, join by link/code, add/edit orders, runner view, lock, Playwright simulated-crew test | The simulated crew test passes in CI, then a real squad completes a real chow run |
| **M2: money** ✅ | Pay-first estimates, receipt split, settle-the-difference, runner tip, Venmo/Cash App/PayPal links, Zelle copy, sent/confirmed tracking | Runner gets paid back without doing the maths |
| **M3: deploy** 🧰 kit ready | Stage 0 on Lightsail, backups, domain + HTTPS (kit in `deploy/`, steps in `docs/DEPLOY.md`) | Public URL in use |
| **M4: accounts** ✅ | Magic link, squads, usuals, preferences | Regulars reorder in one tap |
| **M5: notifications** ✅ | Web Push | Squad gets pinged when a run starts |
| **M6: polish** ✅ | Pay links, history, squad menus with prices (built automatically from squad runs), phone screenshot tour | — |

## 12. Decisions

- [x] **Pay-first by default:** the crew prepays estimate + tip before the runner leaves; differences settle after the receipt. Pay-after is optional. No escrow.
- [x] **Payments:** the app never handles money. Restaurant tax/tip are split in proportion to orders, and each person picks an optional, private runner tip.
- [x] **Avatars:** no photos. Browser-generated identicons from a random seed, with reroll.
- [x] **Non-payers:** factual, runner-only, squad-scoped warning that clears on payment and fades after 60 days. Runners choose "let in," "pay first," or "decline on this run." A declined person can send one appeal per run: pay up front plus an optional pre-tip and note. No app-wide bans.
- [x] **Sign-in:** optional magic-link accounts, built in-house (no auth library). Joining a run never needs one.
- [x] **Who can start a squad run:** anyone in the squad. Admins can remove members and refresh the invite link.
- [x] **License: AGPL-3.0.** Anyone can use, modify and self-host Chow Run, but if they run a modified version as a service, they must offer their source code to that service's users. This covers code only, never user data.

### Still open

- [ ] **Domain name.**
- [ ] **Run data retention period** (30 days suggested).
