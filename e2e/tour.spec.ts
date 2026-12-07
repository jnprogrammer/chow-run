import { test, expect, type Browser, type Page } from "@playwright/test";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * A screenshot tour of every screen at phone size, for reviewing the design.
 * Not an assertion-heavy test: it walks the flows and saves full-page screenshots
 * to tour/ (uploaded by CI). Runs only with TOUR=1.
 */
test.skip(!process.env.TOUR, "Set TOUR=1 to take the screenshot tour.");
test.setTimeout(240_000);

const OUT = "tour";
let n = 0;
async function shot(p: Page, name: string) {
  await mkdir(OUT, { recursive: true });
  await p.waitForTimeout(300);
  n++;
  await p.screenshot({ path: join(OUT, `${String(n).padStart(2, "0")}-${name}.jpg`), fullPage: true, type: "jpeg", quality: 55 });
}

async function phone(browser: Browser, dark = false) {
  const context = await browser.newContext({ colorScheme: dark ? "dark" : "light" });
  return { context, page: await context.newPage() };
}

async function join_(p: Page, code: string, name: string) {
  await p.goto(`/r/${code}`);
  await p.getByLabel("Your name").fill(name);
  await p.getByRole("button", { name: "Join", exact: true }).click();
  await expect(p.getByRole("heading", { name: "Your order" })).toBeVisible();
}

async function add(p: Page, item: string, price: string, extra: { options?: string; notes?: string; backup?: string } = {}) {
  const more = p.getByRole("button", { name: "+ Add another item" });
  if (await more.isVisible()) await more.click();
  const form = p.getByRole("form", { name: "Add an item" });
  await form.getByLabel("Item").fill(item);
  if (extra.options) await form.getByLabel("Size and options").fill(extra.options);
  if (extra.notes) await form.getByLabel("Notes").fill(extra.notes);
  if (extra.backup) await form.getByLabel("Backup choice").fill(extra.backup);
  await form.getByLabel("Price").fill(price);
  await form.getByRole("button", { name: "Add to my order" }).click();
  await p.waitForTimeout(400);
}

test("phone tour: a paid run from start to finish", async ({ browser }) => {
  const live = { timeout: 15_000 };
  const runner = await phone(browser);
  const alpha = await phone(browser);
  const bravo = await phone(browser, true);

  await runner.page.goto("/");
  await shot(runner.page, "home-guest");
  await runner.page.goto("/new");
  await shot(runner.page, "new-run-form");
  await runner.page.getByLabel("Restaurant").fill("McDonald's");
  await runner.page.getByLabel("Your name").fill("Rae Runner");
  await runner.page.getByRole("button", { name: "Start the run" }).click();
  const code = (await runner.page.getByTestId("run-code").textContent())!.trim();
  await shot(runner.page, "runner-just-started");
  const handles = runner.page.getByRole("form", { name: "How you get paid" });
  await handles.getByLabel("Venmo").fill("rae-runs");
  await handles.getByLabel("Zelle").fill("rae@example.com");
  await handles.getByRole("button", { name: "Save" }).click();
  await add(runner.page, "Big Mac", "5.99");

  await alpha.page.goto(`/r/${code}`);
  await shot(alpha.page, "crew-join-form");
  await alpha.page.getByLabel("Your name").fill("Alpha One");
  await alpha.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(alpha.page.getByRole("heading", { name: "Your order" })).toBeVisible();
  await shot(alpha.page, "crew-empty-order");
  await add(alpha.page, "#2 combo", "10.49", { options: "large, Dr Pepper", notes: "no pickles", backup: "#1 combo" });
  await add(alpha.page, "McFlurry", "4.29", { options: "Oreo", backup: "sundae" });
  await alpha.page.getByText("$2", { exact: true }).click();
  await shot(alpha.page, "crew-order-and-pay");

  await join_(bravo.page, code, "Bravo Two");
  await add(bravo.page, "10pc McNuggets", "6.49", { notes: "sweet and sour" });
  await shot(bravo.page, "crew-dark-mode");

  await alpha.page.getByRole("button", { name: "I sent it" }).click();
  await expect(alpha.page.getByTestId("prepay-status")).toBeVisible();
  await shot(alpha.page, "crew-sent");

  await expect(runner.page.getByTestId("unpaid-count")).toContainText("not paid yet", live);
  await shot(runner.page, "runner-live-board");

  await runner.page.getByRole("button", { name: "Lock now" }).click();
  await runner.page.getByRole("button", { name: "Yes, lock it" }).click();
  await shot(runner.page, "runner-locked-counter");
  await runner.page.getByRole("button", { name: /read it/i }).first().click().catch(() => {});
  await shot(runner.page, "runner-cashier-mode");
  await runner.page.keyboard.press("Escape").catch(() => {});
  await runner.page.goto(`/r/${code}`);

  await runner.page.getByRole("button", { name: "Swapped: McFlurry" }).click();
  await shot(runner.page, "runner-swap-form");
  const swap = runner.page.getByRole("form", { name: "Swap McFlurry" });
  await swap.getByLabel("Price each").fill("2.49");
  await swap.getByRole("button", { name: "Save swap" }).click();
  await runner.page.getByRole("button", { name: "Got it: #2 combo" }).click();
  await runner.page.getByRole("button", { name: "Out: 10pc McNuggets" }).click();
  const receipt = runner.page.getByRole("form", { name: "Enter the receipt" });
  await receipt.getByLabel("Subtotal").fill("18.97");
  await receipt.getByLabel("Tax", { exact: true }).fill("1.52");
  await shot(runner.page, "runner-receipt-form");
  await receipt.getByRole("button", { name: "Work out who owes what" }).click();
  await expect(runner.page.getByTestId("settle-up")).toBeVisible();
  await shot(runner.page, "runner-settle-up");

  await expect(alpha.page.getByTestId("settle-status")).toBeVisible(live);
  await shot(alpha.page, "crew-settle-up");
  await expect(bravo.page.getByTestId("crew-money")).toContainText("Settle up", live);
  await shot(bravo.page, "crew-item-out");

  await runner.context.close();
  await alpha.context.close();
  await bravo.context.close();
});

test("phone tour: decline and appeal", async ({ browser }) => {
  const live = { timeout: 15_000 };
  const runner = await phone(browser);
  const charlie = await phone(browser);
  await runner.page.goto("/new");
  await runner.page.getByLabel("Restaurant").fill("Taco Bell");
  await runner.page.getByText("Pay after", { exact: true }).click();
  await shot(runner.page, "new-run-pay-after");
  await runner.page.getByLabel("Your name").fill("Rae Runner");
  await runner.page.getByRole("button", { name: "Start the run" }).click();
  const code = (await runner.page.getByTestId("run-code").textContent())!.trim();
  await join_(charlie.page, code, "Charlie Three");
  await add(charlie.page, "Crunchwrap", "5.49");
  await shot(charlie.page, "crew-pay-after");
  await runner.page.getByRole("button", { name: "Decline: Charlie Three" }).click(live);
  await shot(runner.page, "runner-decline-confirm");
  await runner.page.getByRole("button", { name: "Yes, decline on this run" }).click();
  await expect(charlie.page.getByTestId("viewer-notice")).toBeVisible(live);
  await shot(charlie.page, "declined-appeal-form");
  await charlie.page.getByText("$2", { exact: true }).click();
  await charlie.page.getByLabel("Note").fill("Paying up front, promise");
  await charlie.page.getByRole("button", { name: "Send to the runner" }).click();
  await shot(charlie.page, "declined-appeal-sent");
  await expect(runner.page.getByTestId("appeals")).toBeVisible(live);
  await shot(runner.page, "runner-appeal");
  await runner.context.close();
  await charlie.context.close();
});

test("phone tour: accounts and squads", async ({ browser }) => {
  const outbox = process.env.EMAIL_OUTBOX_DIR;
  test.skip(!outbox, "needs the email outbox");
  const email = `tour-${Date.now()}@example.com`;
  const p = (await phone(browser)).page;
  await p.goto("/signin");
  await shot(p, "signin");
  await p.getByLabel("Email").fill(email);
  await p.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(p.getByTestId("link-sent")).toBeVisible();
  await shot(p, "signin-link-sent");
  let link = "";
  for (let i = 0; i < 40 && !link; i++) {
    for (const f of (await readdir(outbox!).catch(() => [] as string[])).sort().reverse()) {
      const msg = JSON.parse(await readFile(join(outbox!, f), "utf8"));
      if (msg.to === email) link = /https?:\/\/\S+/.exec(msg.text)?.[0] ?? "";
      if (link) break;
    }
    if (!link) await p.waitForTimeout(250);
  }
  await p.goto(link);
  await shot(p, "signin-verify");
  await p.getByRole("button", { name: "Finish signing in" }).click();
  await shot(p, "profile-welcome");
  await p.getByLabel("Your name").fill("Rae Runner");
  await p.getByRole("button", { name: "Save" }).click();
  const prefs = p.getByRole("form", { name: "Add a preference" });
  await prefs.getByLabel("What").fill("peanuts");
  await prefs.getByRole("button", { name: "Add" }).click();
  await p.waitForTimeout(500);
  await shot(p, "profile");
  await p.goto("/squads");
  await shot(p, "squads-empty");
  await p.getByLabel("Squad name").fill("Second squad");
  await p.getByRole("button", { name: "Start the squad" }).click();
  await expect(p.getByTestId("squad-name")).toBeVisible();
  await shot(p, "squad-page");
  const invite = (await p.getByTestId("invite-url").textContent())!.trim();
  await p.getByRole("link", { name: /Start a run for/ }).click();
  await p.getByLabel("Restaurant").fill("Chipotle");
  await shot(p, "new-run-signed-in");
  await p.getByRole("button", { name: "Start the run" }).click();
  await p.goto("/");
  await shot(p, "home-signed-in");
  await p.goto("/me/history");
  await shot(p, "history");
  await p.goto("/privacy");
  await shot(p, "privacy");
  const guest = (await phone(browser)).page;
  await guest.goto(invite);
  await shot(guest, "invite-signed-out");
});
