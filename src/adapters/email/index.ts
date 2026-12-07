import { env } from "../../config/env.ts";
import { consoleEmailSender } from "./console.ts";
import { outboxEmailSender } from "./outbox.ts";
import { sesConfigFromEnv, sesEmailSender } from "./ses.ts";

/**
 * Adapters wrap outside services so they can be swapped without touching
 * the feature blocks. Blocks depend on this interface, never on a provider.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export function getEmailSender(): EmailSender {
  switch (env.EMAIL_ADAPTER) {
    case "console":
      if (env.isHttps) throw new Error("The console email adapter is for testing only, not a live site.");
      return consoleEmailSender;
    case "outbox": {
      // Test-only, and only when explicitly configured (the simulated crew tests use it).
      const dir = process.env.EMAIL_OUTBOX_DIR;
      if (!dir) throw new Error("EMAIL_ADAPTER=outbox needs EMAIL_OUTBOX_DIR.");
      return outboxEmailSender(dir);
    }
    case "ses":
      return sesEmailSender(sesConfigFromEnv());
    default:
      throw new Error(`Unknown EMAIL_ADAPTER "${env.EMAIL_ADAPTER}"`);
  }
}
