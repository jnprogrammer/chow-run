import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { EmailSender } from "./index.ts";

/**
 * Test-only: writes each email as a JSON file into EMAIL_OUTBOX_DIR, so the simulated
 * crew tests can read sign-in links. Only used when EMAIL_ADAPTER=outbox is set on purpose.
 */
export function outboxEmailSender(dir: string): EmailSender {
  return {
    async send(message) {
      await mkdir(dir, { recursive: true });
      const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
      await writeFile(join(dir, name), JSON.stringify({ ...message, at: new Date().toISOString() }), "utf8");
    },
  };
}
