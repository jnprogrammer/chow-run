/**
 * All configuration comes from environment variables (12-factor).
 * Read lazily so builds don't need runtime secrets.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}. See .env.example.`);
  return value;
}

export const env = {
  get DATABASE_URL(): string {
    return required("DATABASE_URL");
  },
  get APP_URL(): string {
    return process.env.APP_URL ?? "http://localhost:3000";
  },
  get EMAIL_ADAPTER(): string {
    return process.env.EMAIL_ADAPTER ?? "console";
  },
  /**
   * Served over HTTPS (a real deployment). Decides secure-only cookies and whether
   * dev-only helpers are allowed: a production build on home Wi-Fi (http) is still a test.
   */
  get isHttps(): boolean {
    return (process.env.APP_URL ?? "").startsWith("https://");
  },
  get isProduction(): boolean {
    return process.env.NODE_ENV === "production";
  },
};
