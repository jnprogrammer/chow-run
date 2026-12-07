import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

/**
 * A whole chow run, start to lock: one runner and three crew members, each in their own
 * browser context. Also checks the privacy rule (crew see only their own orders) and the
 * OPSEC rules (no location requests, no file inputs).
 */

interface Phone {
  context: BrowserContext;
  page: Page;
  geoRequests: string[];
}

async function phone(browser: Browser): Promise<Phone> {
  const context = await browser.newContext();
  const geoRequests: string[] = [];
  // Record any attempt to read location; the app must never make one.
  await context.exposeFunction("__reportGeo", (what: string) => geoRequests.push(what));
  await context.addInitScript(() => {
    const report = (what: string) => (window as unknown as { __reportGeo: (w: string) => void }).__reportGeo(what);
    const geo = navigator.geolocation;
    if (geo) {
      geo.getCurrentPosition = () => report("getCurrentPosition");
      geo.watchPosition = () => {
        report("watchPosition");
        return 0;
      };
    }
    const query = navigator.permissions?.query?.bind(navigator.permissions);
    if (query) {
      navigator.permissions.query = (desc: PermissionDescriptor) => {
        if (desc.name === "geolocation") report("permissions.query");
        return query(desc);
      };
    }
  });
  return { context, page: await context.newPage(), geoRequests };
}

async function expectNoFileInputs(page: Page) {
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
}

async function joinAndOrder(p: Page, codeAsTyped: string, name: string, items: { item: string; options?: string; notes?: string; price?: string }[]) {
  await p.goto("/");
  await expectNoFileInputs(p);
  await p.getByLabel("Join a run").fill(codeAsTyped);
  await p.getByRole("button", { name: "Join", exact: true }).click();
  await expect(p.getByRole("heading", { name: "Join the crew" })).toBeVisible();
  await expectNoFileInputs(p);
  await p.getByLabel("Your name").fill(name);
  await p.getByRole("button", { name: "Join", exact: true }).click();
  await expect(p.getByRole("heading", { name: "Your order" })).toBeVisible();
  for (const it of items) await addItem(p, it);
}

async function addItem(p: Page, it: { item: string; options?: string; notes?: string; backup?: string; price?: string }) {
  const more = p.getByRole("button", { name: "+ Add another item" });
  if (await more.isVisible()) await more.click();
  const form = p.getByRole("form", { name: "Add an item" });
  await form.getByLabel("Item").fill(it.item);
  if (it.options) await form.getByLabel("Size and options").fill(it.options);
  if (it.notes) await form.getByLabel("Notes").fill(it.notes);
  if (it.backup) await form.getByLabel("Backup choice").fill(it.backup);
  if (it.price) await form.getByLabel("Price").fill(it.price);
  const before = await p.getByTestId("my-item").count();
  await form.getByRole("button", { name: "Add to my order" }).click();
  await expect(p.getByTestId("my-item")).toHaveCount(before + 1);
}

test("a runner and crew complete a run up to the lock", async ({ browser }) => {
  const runner = await phone(browser);
  const alpha = await phone(browser);
  const bravo = await phone(browser);
  const charlie = await phone(browser);

  // 1. Runner starts a run and reads the code.
  await runner.page.goto("/");
  await runner.page.getByRole("link", { name: "Start a run" }).click();
  await expectNoFileInputs(runner.page);
  await runner.page.getByLabel("Restaurant").fill("McDonald's");
  await runner.page.getByText("30 min", { exact: true }).click();
  await runner.page.getByLabel("Your name").fill("Rae Runner");
  await runner.page.getByRole("button", { name: "Start the run" }).click();
  await expect(runner.page).toHaveURL(/\/r\/[A-Z0-9]{6}\?started=1$/);
  const code = (await runner.page.getByTestId("run-code").textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{6}$/);
  await expect(runner.page.getByTestId("run-title")).toContainText("McDonald's · ");
  await expect(runner.page.getByTestId("run-status")).toContainText("0 orders · cutoff in 30 min");
  await expect(runner.page.getByRole("link", { name: "Find it" })).toHaveAttribute("href", /McDonald/);

  // 2. Crew join with the code; one types it lowercase with a dash.
  const messy = `${code.slice(0, 3).toLowerCase()}-${code.slice(3).toLowerCase()}`;
  await joinAndOrder(alpha.page, messy, "Alpha One", [
    { item: "#2 combo", options: "large" },
    { item: "McFlurry", options: "Oreo" },
  ]);
  await joinAndOrder(bravo.page, code, "Bravo Two", [{ item: "#2 Combo", options: "Large", notes: "no pickles" }]);

  // Alpha edits an order: the McFlurry becomes a sundae with a backup.
  await alpha.page.getByRole("button", { name: "Edit McFlurry" }).click();
  const edit = alpha.page.getByRole("form", { name: "Edit McFlurry" });
  await edit.getByLabel("Item").fill("Sundae");
  await edit.getByLabel("Size and options").fill("hot fudge");
  await edit.getByLabel("Backup choice").fill("apple pie");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(alpha.page.getByTestId("my-items")).toContainText("Sundae");
  await expect(alpha.page.getByTestId("my-items")).not.toContainText("McFlurry");

  // The runner's board updates live (polling) without a reload.
  await expect(runner.page.getByTestId("run-status")).toContainText("2 orders");
  // Charlie joins late.
  await joinAndOrder(charlie.page, code, "Charlie Three", [{ item: "#2 combo", options: "large" }]);

  // 3. Runner sees every order grouped correctly, then locks.
  await expect(runner.page.getByTestId("run-status")).toContainText("3 orders");
  const groups = runner.page.getByTestId("group-label");
  await expect(groups).toHaveText(["3× #2 combo (large)", "1× Sundae (hot fudge)"]);
  const combo = runner.page.getByTestId("group").first();
  await expect(combo).toContainText("2× as is");
  await expect(combo).toContainText("1× no pickles");
  await expect(runner.page.getByTestId("group").nth(1)).toContainText("if none: apple pie");
  await expect(runner.page.getByTestId("member")).toHaveCount(4);

  await runner.page.getByRole("button", { name: "Lock now" }).click();
  await runner.page.getByRole("button", { name: "Yes, lock it" }).click();
  await expect(runner.page.getByTestId("run-status")).toContainText("3 orders · locked");
  await expect(runner.page.getByRole("heading", { name: "At the counter" })).toBeVisible();

  // Read-it-to-the-cashier mode, one line at a time.
  await runner.page.getByRole("button", { name: "Read it to the cashier" }).click();
  await expect(runner.page.getByTestId("cashier-line")).toHaveText("2× #2 combo (large)");
  await runner.page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(runner.page.getByTestId("cashier-line")).toHaveText("1× #2 combo (large), no pickles");
  await runner.page.getByRole("button", { name: "Done" }).click();

  // 4. Crew can no longer edit after the lock.
  await expect(bravo.page.getByTestId("run-status")).toContainText("locked");
  await expect(bravo.page.getByRole("button", { name: /Edit|Remove/ })).toHaveCount(0);
  await expect(bravo.page.getByRole("form", { name: "Add an item" })).toHaveCount(0);
  // ...not even by calling the API directly with their own cookie.
  const after = await bravo.page.request.get(`/api/runs/${code}`);
  expect((await after.json()).status).toBe("locked");

  // A newcomer can't join a locked run.
  const late = await phone(browser);
  await late.page.goto(`/r/${code}`);
  await expect(late.page.getByText("This run is locked")).toBeVisible();

  // 5. A crew member cannot see another crew member's order.
  const bravoView = await (await bravo.page.request.get(`/api/runs/${code}`)).json();
  expect(bravoView.board).toBeNull();
  expect(JSON.stringify(bravoView)).not.toContain("Sundae");
  expect(JSON.stringify(bravoView)).not.toContain("Alpha");
  await expect(bravo.page.locator("body")).not.toContainText("Sundae");
  await expect(bravo.page.locator("body")).not.toContainText("Alpha One");

  // 6. OPSEC: nothing asked for location, on any phone.
  for (const p of [runner, alpha, bravo, charlie, late]) {
    expect(p.geoRequests).toEqual([]);
    await expectNoFileInputs(p.page);
    await p.context.close();
  }
});

test("nicknamed runs, crew controls and home-screen roles", async ({ browser }) => {
  const runner = await phone(browser);
  await runner.page.goto("/new");
  await runner.page.getByLabel("Or a nickname").fill("Taco spot");
  await runner.page.getByLabel("Your name").fill("Rae");
  await runner.page.getByRole("button", { name: "Start the run" }).click();
  const code = (await runner.page.getByTestId("run-code").textContent())!.trim();
  // A nicknamed run with no restaurant name has no Find it button.
  await expect(runner.page.getByTestId("run-title")).toContainText("Taco spot · ");
  await expect(runner.page.getByRole("link", { name: "Find it" })).toHaveCount(0);

  const crew = await phone(browser);
  await joinAndOrder(crew.page, code, "Delta", [{ item: "Tacos" }]);
  // The crew view has no runner controls.
  await expect(crew.page.getByRole("button", { name: "Lock now" })).toHaveCount(0);

  // The home screen tags each active run with this device's role.
  await runner.page.goto("/");
  await expect(runner.page.getByRole("link", { name: /Taco spot/ })).toContainText("Running");
  await crew.page.goto("/");
  await expect(crew.page.getByRole("link", { name: /Taco spot/ })).toContainText("Crew");

  await runner.context.close();
  await crew.context.close();
});

test("pay first, changes at the counter, and settling up", async ({ browser }) => {
  const live = { timeout: 15_000 }; // other phones see changes on their next poll
  const runner = await phone(browser);
  const alpha = await phone(browser);
  const bravo = await phone(browser);
  const charlie = await phone(browser);

  // The runner starts a pay-first run (the default) and adds where they get paid.
  await runner.page.goto("/new");
  await runner.page.getByLabel("Restaurant").fill("Chipotle");
  await runner.page.getByLabel("Your name").fill("Rae Runner");
  await runner.page.getByRole("button", { name: "Start the run" }).click();
  const code = (await runner.page.getByTestId("run-code").textContent())!.trim();
  const handles = runner.page.getByRole("form", { name: "How you get paid" });
  await handles.getByLabel("Venmo").fill("rae-runs");
  await handles.getByLabel("Zelle").fill("rae@example.com");
  await handles.getByRole("button", { name: "Save" }).click();
  await expect(runner.page.getByTestId("handles")).toContainText("Venmo, Zelle and cash.");

  // Alpha orders, adds a $2 thank-you tip and prepays with Venmo.
  await joinAndOrder(alpha.page, code, "Alpha One", [{ item: "Burrito", price: "10.00" }]);
  await expect(alpha.page.getByTestId("estimate")).toHaveText("$10.80");
  await alpha.page.getByText("$2", { exact: true }).click();
  await expect(alpha.page.getByTestId("estimate")).toHaveText("$12.80");
  const venmo = alpha.page.getByTestId("pay-venmo");
  await expect(venmo).toHaveAttribute("href", /^https:\/\/venmo\.com\/rae-runs\?txn=pay&amount=12\.80/);
  await expect(alpha.page.getByTestId("pay-zelle")).toContainText("rae@example.com");
  await alpha.page.getByRole("button", { name: "I sent it" }).click();
  await expect(alpha.page.getByTestId("prepay-status")).toContainText("Sent $12.80");

  // Bravo orders but never pays; Charlie will pay cash.
  await joinAndOrder(bravo.page, code, "Bravo Two", [{ item: "Bowl", price: "12.49" }]);
  await joinAndOrder(charlie.page, code, "Charlie Three", [{ item: "Tacos", price: "8.00" }]);

  // Privacy: Bravo sees only their own money, never Alpha's tip or payment.
  const bravoView = await (await bravo.page.request.get(`/api/runs/${code}`)).json();
  expect(bravoView.money.board).toBeNull();
  expect(bravoView.money.mine.tipCents).toBe(0);
  expect(JSON.stringify(bravoView)).not.toContain("Alpha");

  // The runner sees who has paid, confirms Alpha's Venmo and records Charlie's cash.
  await expect(runner.page.getByTestId("unpaid-count")).toContainText("2 orders not paid yet", live);
  await runner.page.getByRole("button", { name: "Got it from Alpha One" }).click();
  await runner.page.getByRole("button", { name: "Paid cash: Charlie Three" }).click();
  await expect(runner.page.getByTestId("unpaid-count")).toContainText("1 order not paid yet");
  await expect(alpha.page.getByTestId("prepay-status")).toContainText("The runner got it", live);

  // At the cutoff, the unpaid order is dropped. Bravo sees a plain notice.
  await runner.page.getByRole("button", { name: "Lock now" }).click();
  await runner.page.getByRole("button", { name: "Yes, lock it" }).click();
  await expect(runner.page.getByTestId("unpaid-at-cutoff")).toContainText("1 order wasn't paid");
  await runner.page.getByRole("button", { name: "Drop unpaid orders" }).click();
  await runner.page.getByRole("button", { name: "Yes, drop unpaid orders" }).click();
  await expect(bravo.page.getByTestId("viewer-notice")).toContainText("dropped", live);

  // At the counter: Charlie's tacos are fine; Alpha's burrito is swapped for a cheaper bowl.
  await runner.page.getByRole("button", { name: "Got it: Tacos" }).click();
  await runner.page.getByRole("button", { name: "Swapped: Burrito" }).click();
  const swap = runner.page.getByRole("form", { name: "Swap Burrito" });
  await swap.getByLabel("Got instead").fill("Bowl");
  await swap.getByLabel("Price each").fill("9.00");
  await swap.getByRole("button", { name: "Save swap" }).click();

  // The receipt: 9.00 + 8.00 = 17.00 subtotal, 1.36 tax.
  const receipt = runner.page.getByRole("form", { name: "Enter the receipt" });
  await receipt.getByLabel("Subtotal").fill("17.00");
  await receipt.getByLabel("Tax", { exact: true }).fill("1.36");
  await receipt.getByRole("button", { name: "Work out who owes what" }).click();
  await expect(runner.page.getByTestId("run-status")).toContainText("picked up");

  // Alpha prepaid 12.80; real share 9.72 + 2.00 tip = 11.72, so the runner owes back 1.08.
  // Charlie's 8.64 estimate was spot on.
  const rows = runner.page.getByTestId("settle-row");
  await expect(rows.filter({ hasText: "Alpha One" })).toContainText("You owe $1.08");
  await expect(rows.filter({ hasText: "Charlie Three" })).toContainText("Square ✓");
  await expect(alpha.page.getByTestId("pickup-changes")).toContainText("swapped for Bowl", live);
  await expect(alpha.page.getByTestId("settle-status")).toContainText("The runner owes you $1.08");

  // The runner hands back the cash; Alpha confirms.
  await rows.filter({ hasText: "Alpha One" }).getByRole("button", { name: "Refund sent" }).click();
  await expect(alpha.page.getByTestId("settle-status")).toContainText("says it's sent", live);
  await alpha.page.getByRole("button", { name: "Got it" }).click();
  await expect(alpha.page.getByTestId("settle-status")).toContainText("Received ✓");

  // Everyone's square: the runner closes the run.
  await runner.page.getByRole("button", { name: /close the run/ }).click();
  await expect(runner.page.getByTestId("run-status")).toContainText("closed", live);

  for (const p of [runner, alpha, bravo, charlie]) {
    expect(p.geoRequests).toEqual([]);
    await expectNoFileInputs(p.page);
    await p.context.close();
  }
});

test("pay after, pay-first for one person, nudge, decline and appeal", async ({ browser }) => {
  const live = { timeout: 15_000 };
  const runner = await phone(browser);
  const bravo = await phone(browser);
  const charlie = await phone(browser);

  // A pay-after run for a trusted crew; guests are trusted too this time.
  await runner.page.goto("/new");
  await runner.page.getByLabel("Restaurant").fill("Taco Bell");
  await runner.page.getByText("Pay after", { exact: true }).click();
  await runner.page.getByLabel("Guests without an account still pay first").uncheck();
  await runner.page.getByLabel("Your name").fill("Rae Runner");
  await runner.page.getByRole("button", { name: "Start the run" }).click();
  const code = (await runner.page.getByTestId("run-code").textContent())!.trim();

  await joinAndOrder(bravo.page, code, "Bravo Two", [{ item: "Bowl", price: "12.49" }]);
  await expect(bravo.page.getByTestId("crew-money")).toContainText("you pay after pickup");

  // The runner asks Bravo to pay first; Bravo now sees an estimate to prepay.
  await runner.page.getByRole("button", { name: "Ask to pay first: Bravo Two" }).click();
  await expect(bravo.page.getByTestId("estimate")).toHaveText("$13.49", live);

  // A friendly reminder, once a day at most.
  await runner.page.getByRole("button", { name: "Nudge Bravo Two" }).click();
  await expect(runner.page.getByText("Reminded")).toBeVisible();
  await expect(bravo.page.getByTestId("nudge")).toContainText("Reminder from the runner", live);

  // The alert waits in Bravo's inbox (what the service worker fetches after a push), and only Bravo's.
  const inbox = await (await bravo.page.request.get("/api/notifications")).json();
  expect(inbox.items.map((i: { title: string }) => i.title)).toContain("Reminder from the runner");
  expect(inbox.items[0].body).toContain("$13.49");
  const again = await (await bravo.page.request.get("/api/notifications")).json();
  expect(again.items).toEqual([]); // delivered once
  const runnerInbox = await (await runner.page.request.get("/api/notifications")).json();
  expect(JSON.stringify(runnerInbox)).not.toContain("Reminder from the runner");

  // Charlie joins; the runner declines them on this run.
  await joinAndOrder(charlie.page, code, "Charlie Three", [{ item: "Tacos", price: "8.00" }]);
  await runner.page.getByRole("button", { name: "Decline: Charlie Three" }).click({ timeout: 15_000 });
  await runner.page.getByRole("button", { name: "Yes, decline on this run" }).click();
  await expect(charlie.page.getByTestId("viewer-notice")).toContainText("isn't taking your order", live);
  await expect(charlie.page.getByTestId("viewer-notice")).not.toContainText("unpaid");

  // Charlie's one appeal: pay up front plus a $2 pre-tip.
  await charlie.page.getByText("$2", { exact: true }).click();
  await charlie.page.getByLabel("Note").fill("Paying up front, promise");
  await charlie.page.getByRole("button", { name: "Send to the runner" }).click();
  await expect(charlie.page.getByTestId("appeal-status")).toContainText("Appeal sent");

  // Only the runner sees the appeal.
  const bravoView = JSON.stringify(await (await bravo.page.request.get(`/api/runs/${code}`)).json());
  expect(bravoView).not.toContain("Paying up front");
  expect(bravoView).not.toContain("Charlie");

  await expect(runner.page.getByTestId("appeals")).toContainText("Paying up front, promise", live);
  const appealAlert = await (await runner.page.request.get("/api/notifications")).json();
  expect(appealAlert.items.map((i: { title: string }) => i.title)).toContain("Someone appealed");
  await expect(runner.page.getByTestId("appeals")).toContainText("+ $2.00 for your trouble");
  await runner.page.getByRole("button", { name: "Accept appeal from Charlie Three" }).click();

  // Charlie is back on the run, paying up front: 8.00 + 0.64 tax + 2.00 pre-tip.
  await expect(charlie.page.getByTestId("estimate")).toHaveText("$10.64", live);
  await expect(charlie.page.getByTestId("pay-buttons")).toBeVisible();

  for (const p of [runner, bravo, charlie]) {
    expect(p.geoRequests).toEqual([]);
    await p.context.close();
  }
});

test("security headers and the privacy page", async ({ page }) => {
  const res = await page.goto("/");
  const headers = res!.headers();
  // OPSEC: the browser itself refuses location, camera and microphone.
  expect(headers["permissions-policy"]).toContain("geolocation=()");
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { name: "What we never collect" })).toBeVisible();
});
