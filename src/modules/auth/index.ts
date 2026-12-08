// Public entry point for the auth block: optional accounts and email sign-in links.
// Client components may import TYPES from here only: it uses the database.
import { getEmailSender } from "../../adapters/email/index.ts";
import { createMagicLink } from "./db.ts";
import { signInEmail } from "./rules.ts";
import { safeNextPath } from "./next-path.ts";

export { safeNextPath };

export { normaliseEmail, MAGIC_LINK_TTL_MIN, SESSION_DAYS, SESSION_COOKIE, MAX_LINKS_PER_HOUR } from "./rules.ts";
export { consumeMagicLink, findUserBySession, endSession, updateUser, deleteUser, type User } from "./db.ts";

/**
 * Email a one-time sign-in link. `appUrl` is the app's configured public address (APP_URL),
 * never the request's Host header, so nobody can make the email point somewhere else.
 */
export async function sendSignInLink(email: unknown, appUrl: string, next?: unknown, now = new Date()): Promise<void> {
  const { email: to, token } = await createMagicLink(email, now);
  const params = new URLSearchParams({ token });
  const path = safeNextPath(next);
  if (path !== "/") params.set("next", path);
  const link = `${appUrl.replace(/\/$/, "")}/signin/verify?${params}`;
  await getEmailSender().send({ to, ...signInEmail(link) });
}
