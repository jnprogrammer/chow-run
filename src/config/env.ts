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
    return process.env.APP_URL ?? "http://localhost:3420";
  },
  get EMAIL_ADAPTER(): string {
    return process.env.EMAIL_ADAPTER ?? "console";
  },
  /** Lets a production build use the console/outbox email adapters. Tests only. */
  get ALLOW_DEV_EMAIL(): boolean {
    return process.env.ALLOW_DEV_EMAIL === "1";
  },
  get EMAIL_OUTBOX_DIR(): string {
    return process.env.EMAIL_OUTBOX_DIR ?? ".email-outbox";
  },
  get isProduction(): boolean {
    return process.env.NODE_ENV === "production";
  },
};
