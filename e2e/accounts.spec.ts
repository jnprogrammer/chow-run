import { test, expect, type Browser, type Page } from "@playwright/test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Optional accounts: magic-link sign-in, squads with invite links, squad runs on the home
 * screen, "My usual", preferences on the runner's board, history and sign-out.
 * Needs EMAIL_ADAPTER=outbox and EMAIL_OUTBOX_DIR (set in CI) to read the sign-in emails.
 */

const outbox = process.env.EMAIL_OUTBOX_DIR;
test.skip(!outbox, "Set EMAIL_ADAPTER=outbox and EMAIL_OUTBOX_DIR to run the account tests.");

const live = { timeout: 15_000 };

async function latestLinkFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const files = (await readdir(outbox!).catch(() => [] as string[])).sort().reverse();
    for (const f of files) {
      const msg = JSON.parse(await readFile(join(outbox!, f), "utf8")) as { to: string; text: string };
      if (msg.to !== email) continue;
      const url = /https?:\/\/\S+/.exec(msg.text)?.[0];
      if (url) return url;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No sign-in email for ${email}`);
}

async function requestLink(p: Page, email: string): Promise<string> {
  await p.getByLabel("Email").fill(email);
  await p.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(p.getByTestId("link-sent")).toBeVisible();
  return latestLinkFor(email);
}

async function signIn(p: Page, email: string): Promise<string> {
  const link = await requestLink(p, email);
  await p.goto(link);
  // Opening the link alone doesn't sign in (email scanners open links); a tap does.
  await p.getByRole("button", { name: "Finish signing in" }).click();
  return link;
}

async function newPhone(browser: Browser) {
  const context = await browser.newContext();
  return { context, page: await context.newPage() };
}

test("accounts, squads, usuals and preferences", async ({ browser }) => {
  const stamp = Date.now();
  const raeEmail = `rae-${stamp}@example.com`;
  const alphaEmail = `alpha-${stamp}@example.com`;
  const rae = await newPhone(browser);
  const alpha = await newPhone(browser);

  // Rae signs in for the first time and picks a name.
  await rae.page.goto("/signin");
  const raeLink = await signIn(rae.page, raeEmail);
  await expect(rae.page.getByRole("heading", { name: "Welcome to Chow Run" })).toBeVisible();
  await rae.page.getByLabel("Your name").fill("Rae Runner");
  await rae.page.getByRole("button", { name: "Save" }).click();
  await expect(rae.page.getByRole("heading", { name: "Your profile" })).toBeVisible();

  // A used link can't be used again.
  await rae.page.goto(raeLink);
  await rae.page.getByRole("button", { name: "Finish signing in" }).click();
  await expect(rae.page.getByText(/expired or was already used/)).toBeVisible();

  // Saved handles are copied onto every run Rae starts.
  await rae.page.goto("/me");
  const handles = rae.page.getByRole("form", { name: "How you get paid" });
  await handles.getByLabel("Venmo").fill("rae-runs");
  await handles.getByRole("button", { name: "Save" }).click();
  await expect(handles.getByText("Saved ✓")).toBeVisible();

  // Rae starts a squad and gets an invite link.
  await rae.page.goto("/squads");
  await rae.page.getByLabel("Squad name").fill("Second squad");
  await rae.page.getByRole("button", { name: "Start the squad" }).click();
  await expect(rae.page.getByTestId("squad-name")).toHaveText("Second squad");
  const invite = (await rae.page.getByTestId("invite-url").textContent())!.trim();
  expect(invite).toMatch(/\/s\/[A-Z0-9]{8}$/);

  // Alpha opens the invite, signs in, picks a name and comes straight back to join.
  await alpha.page.goto(invite);
  await alpha.page.getByRole("link", { name: "Sign in to join" }).click();
  await signIn(alpha.page, alphaEmail);
  await alpha.page.getByLabel("Your name").fill("Alpha One");
  await alpha.page.getByRole("button", { name: "Save" }).click();
  await alpha.page.getByRole("button", { name: "Join Second squad" }).click();
  await expect(alpha.page.getByTestId("squad-members")).toContainText("Rae Runner");
  await expect(alpha.page.getByTestId("squad-members")).toContainText("Alpha One");

  // Alpha notes an allergy; only runners will see it.
  await alpha.page.goto("/me");
  const prefs = alpha.page.getByRole("form", { name: "Add a preference" });
  await prefs.getByLabel("Kind").selectOption("allergy");
  await prefs.getByLabel("What").fill("peanuts");
  await prefs.getByRole("button", { name: "Add" }).click();
  await expect(alpha.page.getByTestId("preferences")).toContainText("peanuts");

  // Rae starts a run for the squad; name and Venmo are filled in.
  await rae.page.getByRole("link", { name: "Start a run for Second squad" }).click();
  await expect(rae.page.getByLabel("Your name")).toHaveValue("Rae Runner");
  await rae.page.getByLabel("Restaurant").fill("Chipotle");
  await rae.page.getByRole("button", { name: "Start the run" }).click();
  await expect(rae.page.getByTestId("handles")).toContainText("Venmo and cash.");

  // Alpha sees the squad run on the home screen, joins with their name, orders and saves a usual.
  await alpha.page.goto("/");
  await alpha.page.getByTestId("squad-run-list").getByRole("link", { name: /Chipotle/ }).click();
  await expect(alpha.page.getByLabel("Your name")).toHaveValue("Alpha One");
  await alpha.page.getByRole("button", { name: "Join", exact: true }).click();
  const add = alpha.page.getByRole("form", { name: "Add an item" });
  await add.getByLabel("Item").fill("Burrito");
  await add.getByLabel("Price").fill("10.00");
  await add.getByRole("button", { name: "Add to my order" }).click();
  await expect(alpha.page.getByTestId("my-item")).toHaveCount(1);
  await alpha.page.getByRole("button", { name: "Save as my usual" }).click();
  await expect(alpha.page.getByRole("status")).toContainText("Saved as your usual");

  // The runner sees Alpha's allergy next to their order.
  await expect(rae.page.getByTestId("member-preferences")).toContainText("Allergy: peanuts", live);

  // Next time: a new Chipotle run, and Alpha adds their usual in one tap.
  await rae.page.goto("/new");
  await rae.page.getByLabel("Restaurant").fill("chipotle");
  await rae.page.getByRole("button", { name: "Start the run" }).click();
  const code = (await rae.page.getByTestId("run-code").textContent())!.trim();
  await alpha.page.goto(`/r/${code}`);
  await alpha.page.getByRole("button", { name: "Join", exact: true }).click();
  await alpha.page.getByRole("button", { name: "Add my usual" }).click();
  await expect(alpha.page.getByTestId("my-items")).toContainText("Burrito");

  // Squad menu: the next squad run at Chipotle offers what the squad ordered, with the price.
  await rae.page.goto("/squads");
  await rae.page.getByRole("link", { name: /Second squad/ }).click();
  await rae.page.getByRole("link", { name: "Start a run for Second squad" }).click();
  await expect(rae.page.getByRole("heading", { name: "Start a run" })).toBeVisible();
  await rae.page.getByLabel("Restaurant").fill("Chipotle");
  await rae.page.getByRole("button", { name: "Start the run" }).click();
  const squadCode = (await rae.page.getByTestId("run-code").textContent())!.trim();
  await alpha.page.goto(`/r/${squadCode}`);
  await alpha.page.getByRole("button", { name: "Join", exact: true }).click();
  await expect(alpha.page.getByTestId("squad-menu")).toContainText("Burrito · $10.00");
  await alpha.page.getByRole("button", { name: "Quick pick: Burrito · $10.00" }).click();
  const form = alpha.page.getByRole("form", { name: "Add an item" });
  await expect(form.getByLabel("Item")).toHaveValue("Burrito");
  await expect(form.getByLabel("Price")).toHaveValue("10.00");

  // History lists Alpha's runs.
  await alpha.page.goto("/me/history");
  await expect(alpha.page.getByTestId("history")).toContainText("Chipotle");

  // Rae sets a regular run for the squad; Alpha sees it but can't change it.
  await rae.page.goto("/squads");
  await rae.page.getByRole("link", { name: /Second squad/ }).click();
  const regular = rae.page.getByRole("form", { name: "Add a regular run" });
  await regular.getByLabel("Restaurant").fill("Taco Bell");
  await regular.getByLabel("Tue").check();
  await regular.getByLabel("Time").fill("11:30");
  await regular.getByRole("button", { name: "Add regular run" }).click();
  await expect(rae.page.getByTestId("regular-runs")).toContainText("Taco Bell · Tue · 11:30 AM");
  const squadUrl = rae.page.url();
  // Squad stats: who ran, and what the squad orders most.
  await expect(rae.page.getByTestId("squad-runners")).toContainText("Rae Runner2 runs");
  await expect(rae.page.getByTestId("squad-top-items")).toContainText("Burrito · Chipotle");
  await alpha.page.goto(squadUrl);
  await expect(alpha.page.getByTestId("regular-runs")).toContainText("Taco Bell · Tue · 11:30 AM");
  await expect(alpha.page.getByRole("form", { name: "Add a regular run" })).toHaveCount(0);
  // The alert's link opens Start a run with the squad and restaurant filled in.
  const squadId = squadUrl.split("/").pop()!;
  await alpha.page.goto(`/new?squad=${squadId}&restaurant=Taco+Bell`);
  await expect(alpha.page.getByLabel("Restaurant")).toHaveValue("Taco Bell");
  await expect(alpha.page.locator("#squadId")).toHaveValue(squadId);

  // Signing out works on this device.
  await alpha.page.goto("/me");
  await alpha.page.getByRole("button", { name: "Sign out on this device" }).click();
  await expect(alpha.page.getByRole("link", { name: "Sign in" })).toBeVisible();

  // Rae deletes their account. Alpha becomes the squad admin, and Rae's email starts fresh.
  await rae.page.goto("/me");
  await rae.page.getByRole("button", { name: "Delete my account" }).click();
  const del = rae.page.getByRole("form", { name: "Delete your account" });
  await expect(del.getByRole("button", { name: "Delete for good" })).toBeDisabled();
  await del.getByLabel("Type delete to confirm").fill("delete");
  await del.getByRole("button", { name: "Delete for good" }).click();
  await expect(rae.page.getByText("Your account is deleted.")).toBeVisible();
  await expect(rae.page.getByRole("link", { name: "Sign in" })).toBeVisible();

  await alpha.page.goto("/signin");
  await signIn(alpha.page, alphaEmail);
  await expect(alpha.page.getByTestId("account-link")).toHaveText("Alpha One");
  await alpha.page.goto("/squads");
  await alpha.page.getByRole("link", { name: /Second squad/ }).click();
  await expect(alpha.page.getByTestId("squad-members")).not.toContainText("Rae Runner");
  await expect(alpha.page.getByTestId("invite-url")).toBeVisible(); // admins see the invite link

  await rae.page.goto("/signin");
  await signIn(rae.page, raeEmail);
  await expect(rae.page.getByRole("heading", { name: "Welcome to Chow Run" })).toBeVisible();

  await rae.context.close();
  await alpha.context.close();
});
