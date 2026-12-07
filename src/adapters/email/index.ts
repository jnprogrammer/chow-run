import { env } from "../../config/env.ts";
import { consoleEmailSender } from "./console.ts";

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
      if (env.isProduction) throw new Error("The console email adapter is for development only.");
      return consoleEmailSender;
    // case "ses": return sesEmailSender;   // added with magic links (milestone M4)
    default:
      throw new Error(`Unknown EMAIL_ADAPTER "${env.EMAIL_ADAPTER}"`);
  }
}
