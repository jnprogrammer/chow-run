/** Only same-site paths are allowed as "where to go after signing in". */
export function safeNextPath(next: unknown): string {
  return typeof next === "string" && /^\/(?!\/)[\w\-/?=&.%]*$/.test(next) && !next.includes("\\") ? next : "/";
}
