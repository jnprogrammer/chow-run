# Field test: a real chow run from your Mac

Before going public, run Chow Run on your Mac and let real phones use it over your own Wi-Fi. Nothing leaves your network, and it's the "a real squad completes a real chow run" check from the roadmap.

## Set up (10 minutes)

1. **Find your Mac's address on the Wi-Fi:** System Settings → Wi-Fi → Details → **IP address** (something like `192.168.1.23`).
2. **Tell Chow Run about it.** In `.env.local`, set:
   ```
   APP_URL=http://192.168.1.23:3000
   ```
   (Share links and sign-in links use this address, so they open on phones.)
3. **Start the database and the app:**
   ```bash
   docker compose up -d db
   npm run db:migrate
   npm run field            # builds and runs the production version on your Wi-Fi
   ```
   In a second terminal, for cutoff reminders and auto-lock:
   ```bash
   npm run worker
   ```
4. If macOS asks whether to allow incoming connections for `node`, click **Allow**.
5. On a phone **on the same Wi-Fi**, open `http://192.168.1.23:3000`.

**What won't work on Wi-Fi:** push alerts (browsers only allow them on HTTPS, so they come with the real deployment). Sign-in links are printed in the terminal running `npm run field`, so you can paste them into a phone. Everything else works as it will live.

## The test run (one lunch)

The runner uses one phone; at least 3 people use their own phones as crew.

**Runner**
- [ ] Start a run (pay first), add your Venmo / Cash App / Zelle, share the link in the group chat.
- [ ] Watch orders come in; check the grouped list makes sense ("2× #2 combo, 1 no pickles").
- [ ] Confirm prepayments as they arrive ("Got it"); record any cash.
- [ ] Lock it. Use **Read it to the cashier** at the counter.
- [ ] Mark one item swapped and one item out (even if they weren't).
- [ ] Enter the real receipt. Do the totals match the receipt to the cent?
- [ ] Settle any top-ups / refunds, then close the run.

**Crew**
- [ ] Open the link from the group chat and join without signing up. How long did it take?
- [ ] Order with a note and a backup choice; edit it once before the cutoff.
- [ ] Add a tip, tap a pay button: does the payment app open with the right amount?
- [ ] After pickup: is the "swapped" / "out" heads-up clear? Is what you owe obvious?

**Also try**
- [ ] One person signs in (link from the terminal), creates a squad, invites another; start a squad run.
- [ ] Save "My usual", then use "Add my usual" on a second run.
- [ ] Decline someone, have them appeal with a pre-tip, accept it.

## Write down

- Anything confusing, slow, or that needed explaining.
- Any total that didn't match the receipt.
- What people said out loud while using it (the words they use for things are gold).

Bring the notes back and we'll fix what comes up before going live.
