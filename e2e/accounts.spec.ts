import { test, expect, type Browser, type Page } from "@playwright/test";
import { latestSignInLink, signIn, uniqueEmail } from "./mail.ts";

/**
 * Accounts: sign in by email link, save a usual and an allergy, join a run with the
 * usual in one tap, and check the runner (and only the runner) sees the allergy.
 */

async function newPhone(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

async function startRun(page: Page, restaurant: string, name: string): Promise<string> {
  await page.goto("/new");
  await page.getByLabel("Restaurant").fill(restaurant);
  await page.getByLabel("Your name").fill(name);
  await page.getByRole("button", { name: "Start the run" }).click();
  await expect(page.getByTestId("run-code")).toBeVisible();
  return (await page.getByTestId("run-code").textContent())!.trim();
}

test("sign in, save a usual and an allergy, and join a run with one tap", async ({ browser }) => {
  const email = uniqueEmail("alpha");
  const alpha = await newPhone(browser);

  // Sign in by email link; a new account picks a name first.
  await signIn(alpha, email);
  await expect(alpha).toHaveURL(/\/account\?welcome=1/);
  await alpha.getByLabel("Your name").fill("Alpha Account");
  await alpha.getByRole("button", { name: "Continue" }).click();
  await expect(alpha).toHaveURL(/\/$/);
  await expect(alpha.getByRole("link", { name: "Your account" })).toBeVisible();

  // A sign-in link works once.
  const used = await newPhone(browser);
  await used.goto(await latestSignInLink(email));
  await used.getByRole("button", { name: "Sign in" }).click();
  await expect(used.getByText("expired or was already used")).toBeVisible();

  // Save an allergy and a usual for Chick-fil-A on the account page.
  await alpha.goto("/account");
  await alpha.getByLabel("Allergy").check();
  await alpha.getByLabel("Preference", { exact: true }).fill("peanuts");
  await alpha.getByRole("button", { name: "Add", exact: true }).click();
  await expect(alpha.getByTestId("preferences")).toContainText("Allergy: peanuts");

  await alpha.getByRole("button", { name: "Add a usual" }).click();
  await alpha.getByLabel("Restaurant").fill("Chick-fil-A");
  const addItem = alpha.getByRole("form", { name: "Add an item to this usual" });
  await addItem.getByLabel("Item").fill("Spicy deluxe");
  await addItem.getByLabel("Size and options").fill("meal, large");
  await addItem.getByLabel("Notes").fill("no pickles");
  await addItem.getByRole("button", { name: "Add item" }).click();
  await alpha.getByRole("button", { name: "Save usual" }).click();
  await expect(alpha.getByTestId("usual")).toContainText("Chick-fil-A");
  await expect(alpha.getByTestId("usual")).toContainText("1× Spicy deluxe (meal, large), no pickles");

  // A guest runner starts a run, typing the name differently.
  const runner = await newPhone(browser);
  const code = await startRun(runner, "chick fil a", "Rae");

  // Alpha joins: the usual is offered, and one tap joins with it.
  await alpha.goto(`/r/${code}`);
  await expect(alpha.getByTestId("usual-card")).toContainText("Your usual at Chick-fil-A");
  await expect(alpha.getByLabel("Your name")).toHaveValue("Alpha Account");
  await alpha.getByRole("button", { name: "Join with my usual" }).click();
  await expect(alpha.getByTestId("my-items")).toContainText("1× Spicy deluxe");

  // The runner sees the order and the allergy; a guest crew member sees neither.
  await expect(runner.getByTestId("run-status")).toContainText("1 order");
  await expect(runner.getByTestId("member-preferences")).toHaveText("Allergy: peanuts");
  const bravo = await newPhone(browser);
  await bravo.goto(`/r/${code}`);
  await bravo.getByLabel("Your name").fill("Bravo");
  await bravo.getByRole("button", { name: "Join", exact: true }).click();
  await expect(bravo.getByRole("heading", { name: "Your order" })).toBeVisible();
  const bravoView = await (await bravo.request.get(`/api/runs/${code}`)).json();
  expect(JSON.stringify(bravoView)).not.toContain("peanuts");
  expect(JSON.stringify(bravoView)).not.toContain("Spicy");

  // Alpha adds a lemonade and updates the usual from the run.
  const form = alpha.getByRole("form", { name: "Add an item" });
  await form.getByLabel("Item").fill("Lemonade");
  await form.getByRole("button", { name: "Add to my order" }).click();
  await expect(alpha.getByTestId("my-item")).toHaveCount(2);
  await alpha.getByRole("button", { name: "Update my usual" }).click();
  await expect(alpha.getByText("Your usual is updated.")).toBeVisible();

  // On the next Chick-fil-A run, joining without it still leaves a one-tap "Add my usual".
  const code2 = await startRun(runner, "Chick-fil-A", "Rae");
  await alpha.goto(`/r/${code2}`);
  await alpha.getByRole("button", { name: "Join without it" }).click();
  await expect(alpha.getByTestId("usual-card")).toContainText("Lemonade");
  await alpha.getByRole("button", { name: "Add my usual" }).click();
  await expect(alpha.getByTestId("my-item")).toHaveCount(2);

  // At the counter, the allergy is at the top of the runner's list.
  await runner.getByRole("button", { name: "Lock now" }).click();
  await runner.getByRole("button", { name: "Yes, lock it" }).click();
  await expect(runner.getByTestId("allergies")).toHaveText("Allergies: Alpha Account: peanuts");

  // A different restaurant offers no usual.
  const code3 = await startRun(runner, "Taco Bell", "Rae");
  await alpha.goto(`/r/${code3}`);
  await expect(alpha.getByRole("heading", { name: "Join the crew" })).toBeVisible();
  await expect(alpha.getByTestId("usual-card")).toHaveCount(0);

  // Sign out.
  await alpha.goto("/account");
  await alpha.getByRole("button", { name: "Sign out" }).click();
  await expect(alpha.getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("guest orders follow you into your account, on any device", async ({ browser }) => {
  const runner = await newPhone(browser);
  const code = await startRun(runner, "Wendy's", "Rae");

  // Charlie joins as a guest, then signs in on the same phone.
  const charlie = await newPhone(browser);
  await charlie.goto(`/r/${code}`);
  await charlie.getByLabel("Your name").fill("Charlie");
  await charlie.getByRole("button", { name: "Join", exact: true }).click();
  const form = charlie.getByRole("form", { name: "Add an item" });
  await form.getByLabel("Item").fill("Baconator");
  await form.getByRole("button", { name: "Add to my order" }).click();
  await expect(charlie.getByTestId("my-item")).toHaveCount(1);
  await expect(charlie.getByText("to save this as your usual")).toBeVisible();

  const email = uniqueEmail("charlie");
  await signIn(charlie, email, `/signin?next=/r/${code}`);
  await charlie.getByLabel("Your name").fill("Charlie");
  await charlie.getByRole("button", { name: "Continue" }).click();
  await expect(charlie).toHaveURL(new RegExp(`/r/${code}$`));
  await expect(charlie.getByRole("button", { name: "Save as my usual" })).toBeVisible();

  // On a second phone, the same account sees the run and its order.
  const laptop = await newPhone(browser);
  await signIn(laptop, email);
  await expect(laptop).toHaveURL(/\/$/);
  await expect(laptop.getByRole("link", { name: /Wendy's/ })).toContainText("Crew");
  await laptop.goto(`/r/${code}`);
  await expect(laptop.getByTestId("my-items")).toContainText("Baconator");
});
