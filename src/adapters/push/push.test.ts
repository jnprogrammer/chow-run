import { test } from "node:test";
import assert from "node:assert/strict";
import { createPublicKey, verify } from "node:crypto";
import { generateVapidKeys, vapidAuthorization } from "./vapid.ts";
import { isAcceptableEndpoint } from "./index.ts";

test("VAPID keys round-trip and sign a valid ES256 token", () => {
  const keys = generateVapidKeys();
  assert.equal(Buffer.from(keys.publicKey, "base64url").length, 65);
  const now = new Date("2026-12-07T12:00:00Z");
  const header = vapidAuthorization("https://fcm.googleapis.com/fcm/send/abc", { ...keys, subject: "https://chowrun.example" }, now);
  const match = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header);
  assert.ok(match, header);
  const [, h, c, s, k] = match;
  assert.equal(k, keys.publicKey);
  const claims = JSON.parse(Buffer.from(c!, "base64url").toString());
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.sub, "https://chowrun.example");
  assert.equal(claims.exp, Math.floor(now.getTime() / 1000) + 12 * 3600);

  const raw = Buffer.from(keys.publicKey, "base64url");
  const pub = createPublicKey({
    key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") },
    format: "jwk",
  });
  const ok = verify("sha256", Buffer.from(`${h}.${c}`), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(s!, "base64url"));
  assert.ok(ok, "signature verifies with the public key");
});

test("only public https push endpoints are accepted", () => {
  assert.ok(isAcceptableEndpoint("https://fcm.googleapis.com/fcm/send/abc"));
  assert.ok(isAcceptableEndpoint("https://web.push.apple.com/QGx"));
  assert.ok(!isAcceptableEndpoint("http://fcm.googleapis.com/x"));
  assert.ok(!isAcceptableEndpoint("https://localhost/x"));
  assert.ok(!isAcceptableEndpoint("https://127.0.0.1/x"));
  assert.ok(!isAcceptableEndpoint("https://10.0.0.5/x"));
  assert.ok(!isAcceptableEndpoint("https://192.168.1.1/x"));
  assert.ok(!isAcceptableEndpoint("https://[::1]/x"));
  assert.ok(!isAcceptableEndpoint(42));
});
