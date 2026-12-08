import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

// Simulated crew runs: each person is a separate browser context, like separate phones.
// Locally this starts `npm run dev`. In CI it runs the standalone server from `npm run build`,
// the same server the Docker image ships.
const port = Number(process.env.PORT ?? 3420);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;
/** Sign-in emails land here as JSON files; e2e/mail.ts reads the links. */
export const OUTBOX_DIR = resolve(process.env.EMAIL_OUTBOX_DIR ?? ".email-outbox");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "off",
    ...devices["Pixel 7"],
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: process.env.CI ? "npm run start:standalone" : "npm run dev",
        url: `${baseURL}/api/healthz`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          ...(process.env as Record<string, string>),
          EMAIL_ADAPTER: "outbox",
          EMAIL_OUTBOX_DIR: OUTBOX_DIR,
          ALLOW_DEV_EMAIL: "1", // lets the production build in CI use the outbox
          APP_URL: baseURL,
        },
      },
});
