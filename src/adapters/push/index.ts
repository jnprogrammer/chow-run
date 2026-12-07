/**
 * Push adapter. Blocks ask for a sender; they never talk to a push service directly.
 *
 * We send a "tickle": an empty push. The phone's service worker then fetches the actual
 * message from Chow Run over HTTPS. Message content never passes through Apple's or
 * Google's push servers (an OPSEC bonus), and no payload encryption library is needed.
 */
import { vapidAuthorization } from "./vapid.ts";

export type PushResult = "sent" | "gone" | "failed";

export interface PushSender {
  /** Wake one subscription. "gone" means the subscription is dead and should be deleted. */
  tickle(endpoint: string): Promise<PushResult>;
}

/** Push is optional: with no VAPID keys configured, nothing is sent (the in-app inbox still works). */
export const disabledPushSender: PushSender = {
  async tickle() {
    return "failed";
  },
};

export function vapidConfig(): { publicKey: string; privateKey: string; subject: string } | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env.VAPID_SUBJECT ?? process.env.APP_URL ?? "http://localhost:3000" };
}

export function getPushSender(): PushSender {
  const keys = vapidConfig();
  if (!keys) return disabledPushSender;
  return {
    async tickle(endpoint) {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: vapidAuthorization(endpoint, keys), TTL: "86400", Urgency: "normal", "Content-Length": "0" },
          signal: AbortSignal.timeout(5000),
        });
        if (res.status === 404 || res.status === 410) return "gone";
        return res.ok ? "sent" : "failed";
      } catch {
        return "failed";
      }
    },
  };
}

/** Only accept push endpoints on https, so a stored subscription can't make us call internal addresses. */
export function isAcceptableEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 1000) return false;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:") return false;
    const host = url.hostname;
    if (host === "localhost" || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) || host.endsWith(".local") || host.includes(":")) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
