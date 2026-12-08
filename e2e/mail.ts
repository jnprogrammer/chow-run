import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { OUTBOX_DIR } from "../playwright.config.ts";

/** The newest sign-in link emailed to this address (waits for it to arrive). */
export async function latestSignInLink(email: string): Promise<string> {
  let link = "";
  await expect
    .poll(
      async () => {
        const files = (await readdir(OUTBOX_DIR).catch(() => [] as string[])).sort().reverse();
        for (const f of files) {
          const msg = JSON.parse(await readFile(join(OUTBOX_DIR, f), "utf8")) as { to: string; text: string };
          if (msg.to === email) {
            link = /https?:\/\/\S+\/signin\/verify\?\S+/.exec(msg.text)?.[0] ?? "";
            return link;
          }
        }
        return "";
      },
      { timeout: 10_000 },
    )
    .not.toBe("");
  return link;
}

/** Sign in through the real flow: ask for a link, open it, tap Sign in. */
export async function signIn(page: Page, email: string, from = "/signin"): Promise<void> {
  await page.goto(from);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.goto(await latestSignInLink(email));
  await page.getByRole("button", { name: "Sign in" }).click();
}

export function uniqueEmail(name: string): string {
  return `${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
}
