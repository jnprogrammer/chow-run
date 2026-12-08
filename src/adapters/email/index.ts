import { env } from "../../config/env.ts";
import { consoleEmailSender } from "./console.ts";
import { outboxEmailSender } from "./outbox.ts";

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

/**
 * "console" and "outbox" don't deliver anything, so a production server refuses
 * them unless ALLOW_DEV_EMAIL=1 says this is a test run (CI's e2e job does this).
 */
function devOnly(name: string): void {
  if (env.isProduction && !env.ALLOW_DEV_EMAIL) {
    throw new Error(`The ${name} email adapter is for development and tests only.`);
  }
}

export function getEmailSender(): EmailSender {
  switch (env.EMAIL_ADAPTER) {
    case "console":
      devOnly("console");
      return consoleEmailSender;
    case "outbox":
      devOnly("outbox");
      return outboxEmailSender(env.EMAIL_OUTBOX_DIR);
    // case "ses": return sesEmailSender;   // added with deploy (milestone M3)
    default:
      throw new Error(`Unknown EMAIL_ADAPTER "${env.EMAIL_ADAPTER}"`);
  }
}
