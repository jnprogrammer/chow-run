/**
 * Prints a new VAPID key pair for Web Push. Paste the output into .env.local
 * (or your hosting's secrets). Run with: npm run push:keys
 */
import { generateVapidKeys } from "../src/adapters/push/vapid.ts";

const { publicKey, privateKey } = generateVapidKeys();
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log("# Optional: who to contact about these pushes (a mailto: or your site URL)");
console.log("VAPID_SUBJECT=mailto:you@example.com");
