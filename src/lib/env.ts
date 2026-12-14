/** Centralised environment access. Never import secrets into client components. */
export function databaseUrl(): string {
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || process.env.NETLIFY_DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env (local: npm run db:local).");
  return url;
}

export function requireSecret(name: "SESSION_SECRET" | "TOKEN_PEPPER"): string {
  const v = process.env[name];
  if (!v || v.length < 32) {
    if (process.env.NODE_ENV !== "production" && !v) {
      // deterministic dev fallback so `npm run dev` works out of the box; production MUST set it
      return `dev-insecure-${name}-change-me-0000000000000000`;
    }
    throw new Error(`${name} must be set to a random string of at least 32 characters.`);
  }
  return v;
}

export const isProd = process.env.NODE_ENV === "production";

export function appUrl(): string {
  return (process.env.APP_URL || process.env.URL || "http://localhost:3000").replace(/\/$/, "");
}
