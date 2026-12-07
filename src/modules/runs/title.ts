/**
 * Run titles: restaurant + date only. No address, no map, no unit.
 * "McDonald's · Oct 31" means nothing to an outsider; the crew already knows the context.
 * A runner can use a nickname instead ("Taco spot · Oct 31") for one-of-a-kind local places.
 */

export interface RunTitleInput {
  restaurantName?: string | null;
  nickname?: string | null;
  date: Date;
  /** IANA time zone of the runner's device, so the date matches their day. */
  timeZone?: string;
}

export function shortDate(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone }).format(date);
}

export function runTitle({ restaurantName, nickname, date, timeZone }: RunTitleInput): string {
  const name = nickname?.trim() || restaurantName?.trim() || "Chow run";
  return `${name} · ${shortDate(date, timeZone)}`;
}

/** "Find it" is shown only when there's a real restaurant name to search for. */
export function canFindIt(restaurantName?: string | null): boolean {
  return Boolean(restaurantName?.trim());
}
