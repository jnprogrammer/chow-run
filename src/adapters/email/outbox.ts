import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { EmailSender } from "./index.ts";

/**
 * Tests only: writes each email as a JSON file in EMAIL_OUTBOX_DIR, so the
 * Playwright tests can read sign-in links. Never use this for real people.
 */
export function outboxEmailSender(dir: string): EmailSender {
  return {
    async send(message) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${Date.now()}-${randomUUID()}.json`), JSON.stringify(message));
    },
  };
}
