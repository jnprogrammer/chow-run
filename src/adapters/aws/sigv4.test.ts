import { test } from "node:test";
import assert from "node:assert/strict";
import { amzDate, signRequest } from "./sigv4.ts";

// AWS's published Signature Version 4 test suite, case "get-vanilla".
const credentials = { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY" };
const now = new Date("2015-08-30T12:36:00Z");

test("dates are in AWS's compact format", () => {
  assert.equal(amzDate(now), "20150830T123600Z");
});

test("matches AWS's get-vanilla test vector", () => {
  const headers = signRequest({ method: "GET", url: "https://example.amazonaws.com/", region: "us-east-1", service: "service", credentials, now });
  assert.equal(
    headers.authorization,
    "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31",
  );
  assert.equal(headers["x-amz-date"], "20150830T123600Z");
});

test("signs bodies and session tokens", () => {
  const a = signRequest({ method: "POST", url: "https://email.us-east-1.amazonaws.com/v2/email/outbound-emails", region: "us-east-1", service: "ses", credentials, body: "{}", now });
  const b = signRequest({ method: "POST", url: "https://email.us-east-1.amazonaws.com/v2/email/outbound-emails", region: "us-east-1", service: "ses", credentials, body: "{ }", now });
  assert.notEqual(a.authorization, b.authorization);
  const c = signRequest({ method: "POST", url: "https://email.us-east-1.amazonaws.com/x", region: "us-east-1", service: "ses", credentials: { ...credentials, sessionToken: "tok" }, now });
  assert.equal(c["x-amz-security-token"], "tok");
  assert.match(c.authorization!, /SignedHeaders=host;x-amz-date;x-amz-security-token,/);
});
