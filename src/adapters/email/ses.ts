import { signRequest, type AwsCredentials } from "../aws/sigv4.ts";
import type { EmailMessage, EmailSender } from "./index.ts";

/**
 * Amazon SES (API v2) without the AWS SDK: one signed HTTPS request per email.
 * Needs: EMAIL_FROM (a verified sender), AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.
 * Plain text only: no tracking pixels, no link rewriting.
 */
export interface SesConfig {
  region: string;
  from: string;
  credentials: AwsCredentials;
}

export function sesRequest(config: SesConfig, message: EmailMessage, now = new Date()) {
  const url = `https://email.${config.region}.amazonaws.com/v2/email/outbound-emails`;
  const body = JSON.stringify({
    FromEmailAddress: config.from,
    Destination: { ToAddresses: [message.to] },
    Content: {
      Simple: {
        Subject: { Data: message.subject, Charset: "UTF-8" },
        Body: { Text: { Data: message.text, Charset: "UTF-8" } },
      },
    },
  });
  const headers = signRequest({
    method: "POST",
    url,
    region: config.region,
    service: "ses",
    credentials: config.credentials,
    headers: { "content-type": "application/json" },
    body,
    now,
  });
  return { url, body, headers };
}

export function sesEmailSender(config: SesConfig): EmailSender {
  return {
    async send(message) {
      const { url, body, headers } = sesRequest(config, message);
      const res = await fetch(url, { method: "POST", headers, body, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) {
        // Don't log the message (it holds a sign-in link); the status and AWS's error are enough.
        throw new Error(`SES send failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
      }
    },
  };
}

export function sesConfigFromEnv(): SesConfig {
  const from = process.env.EMAIL_FROM;
  const region = process.env.AWS_REGION;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  if (!from || !region || !accessKeyId || !secretAccessKey) {
    throw new Error("EMAIL_ADAPTER=ses needs EMAIL_FROM, AWS_REGION, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.");
  }
  return { from, region, credentials: { accessKeyId, secretAccessKey, sessionToken: process.env.AWS_SESSION_TOKEN || undefined } };
}
