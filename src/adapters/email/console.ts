import type { EmailSender } from "./index.ts";

/** Development only: prints emails (including magic links) to the server log. */
export const consoleEmailSender: EmailSender = {
  async send(message) {
    console.info(`\n--- email to ${message.to} ---\nSubject: ${message.subject}\n\n${message.text}\n---\n`);
  },
};
