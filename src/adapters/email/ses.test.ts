import { test } from "node:test";
import assert from "node:assert/strict";
import { sesRequest } from "./ses.ts";

test("SES request is a signed, plain-text v2 SendEmail", () => {
  const { url, body, headers } = sesRequest(
    { region: "us-east-1", from: "Chow Run <no-reply@chowrun.example>", credentials: { accessKeyId: "AKID", secretAccessKey: "secret" } },
    { to: "rae@example.com", subject: "Your Chow Run sign-in link", text: "Tap this link" },
    new Date("2026-12-07T12:00:00Z"),
  );
  assert.equal(url, "https://email.us-east-1.amazonaws.com/v2/email/outbound-emails");
  const parsed = JSON.parse(body);
  assert.deepEqual(parsed.Destination, { ToAddresses: ["rae@example.com"] });
  assert.equal(parsed.Content.Simple.Body.Text.Data, "Tap this link");
  assert.equal(parsed.Content.Simple.Body.Html, undefined, "no HTML, so no tracking pixels");
  assert.match(headers.authorization!, /^AWS4-HMAC-SHA256 Credential=AKID\/20261207\/us-east-1\/ses\/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=[0-9a-f]{64}$/);
  assert.equal(headers["content-type"], "application/json");
});
