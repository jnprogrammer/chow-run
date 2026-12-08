// Public entry point for the notify block: alerts via empty pushes plus an inbox.
// Server code (database). Other blocks call notify(); pages call the subscription/inbox helpers.
export { notify, saveSubscription, takeInbox, purgeNotifications, pushPublicKey, type Recipient } from "./service.ts";
export { runStarted, cutoffSoon, foodsHere, reminder, appealReceived, runTime, isSafeUrl, type Message } from "./messages.ts";
