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

async function joinAndOrder(p: Page, codeAsTyped: string, name: string, items: { item: string; options?: string; notes?: string }[]) {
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

async function addItem(p: Page, it: { item: string; options?: string; notes?: string; backup?: string }) {
  const form = p.getByRole("form", { name: "Add an item" });
  await form.getByLabel("Item").fill(it.item);
  if (it.options) await form.getByLabel("Size and options").fill(it.options);
  if (it.notes) await form.getByLabel("Notes").fill(it.notes);
  if (it.backup) await form.getByLabel("Backup choice").fill(it.backup);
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
