export class ConfigurationError extends Error {}
export function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new ConfigurationError(`Missing ${name}. See .env.example and README.md.`);
  return value;
}
export function appUrl() {
  const url = new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000");
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") throw new ConfigurationError("BETTER_AUTH_URL must use HTTPS in production.");
  return url.origin;
}
export function authConfigured() { return Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_URL); }
