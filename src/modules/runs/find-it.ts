/**
 * "Find it": a one-way hand-off to the phone's own maps app.
 * Sends the restaurant NAME only. Chow Run never asks for location permission,
 * never embeds a map, and never learns where anyone is or goes.
 */

export type Platform = "ios" | "android" | "other";

export function findItUrl(restaurantName: string, platform: Platform): string {
  const query = encodeURIComponent(restaurantName.trim());
  switch (platform) {
    case "ios":
      return `https://maps.apple.com/?q=${query}`;
    case "android":
      return `geo:0,0?q=${query}`;
    default:
      return `https://www.google.com/maps/search/?api=1&query=${query}`;
  }
}

/** Rough platform guess from the user agent; only used to pick a maps app. */
export function platformFromUserAgent(userAgent: string): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "other";
}
