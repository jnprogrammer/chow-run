/**
 * VAPID (RFC 8292): proves to the browser's push service that a push came from us.
 * Built on node:crypto only: no extra packages.
 */
import { createPrivateKey, generateKeyPairSync, sign, type KeyObject } from "node:crypto";

const b64url = (buf: Buffer | Uint8Array) => Buffer.from(buf).toString("base64url");

/** A new key pair, as the two strings that go in VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY. */
export function generateVapidKeys(): { publicKey: string; privateKey: string } {
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = privateKey.export({ format: "jwk" }) as { x: string; y: string; d: string };
  const pub = Buffer.concat([Buffer.from([0x04]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]);
  return { publicKey: b64url(pub), privateKey: jwk.d };
}

/** The private key as a KeyObject, from the two env strings. */
export function vapidKeyObject(publicKey: string, privateKey: string): KeyObject {
  const pub = Buffer.from(publicKey, "base64url");
  if (pub.length !== 65 || pub[0] !== 0x04) throw new Error("VAPID_PUBLIC_KEY must be an uncompressed P-256 key (65 bytes, base64url).");
  return createPrivateKey({
    key: { kty: "EC", crv: "P-256", x: b64url(pub.subarray(1, 33)), y: b64url(pub.subarray(33, 65)), d: privateKey },
    format: "jwk",
  });
}

/** The Authorization header value for one push request. */
export function vapidAuthorization(
  endpoint: string,
  keys: { publicKey: string; privateKey: string; subject: string },
  now = new Date(),
): string {
  const audience = new URL(endpoint).origin;
  const header = b64url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64url(
    Buffer.from(JSON.stringify({ aud: audience, exp: Math.floor(now.getTime() / 1000) + 12 * 3600, sub: keys.subject })),
  );
  const unsigned = `${header}.${claims}`;
  const signature = sign("sha256", Buffer.from(unsigned), { key: vapidKeyObject(keys.publicKey, keys.privateKey), dsaEncoding: "ieee-p1363" });
  return `vapid t=${unsigned}.${b64url(signature)}, k=${keys.publicKey}`;
}
