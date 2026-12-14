import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { requireSecret } from "@/lib/env";

/**
 * Student activation tokens.
 *  Format:  NWG-XXXX-XXXX-XXXX-XXXX  (16 Crockford base32 chars = 80 bits of entropy)
 *  Storage: HMAC-SHA256(TOKEN_PEPPER, normalized) — the raw token is never stored; it is shown to the
 *           admin exactly once (on creation / regeneration).
 *  Input is normalised so students can type it loosely (lowercase, spaces, O→0, I/L→1, without prefix).
 */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford base32 (no I, L, O, U)

export function generateActivationToken(): { token: string; hash: string; hint: string } {
  const bytes = randomBytes(16);
  let body = "";
  for (let i = 0; i < 16; i++) body += ALPHABET[bytes[i] & 31];
  const token = `NWG-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
  return { token, hash: hashActivationToken(token), hint: body.slice(12) };
}

/** Returns the 16-char canonical body, or null if the input cannot be a token. */
export function normalizeActivationToken(input: string): string | null {
  let s = String(input || "").toUpperCase().replace(/[\s\-_.]/g, "");
  if (s.startsWith("NWG")) s = s.slice(3);
  s = s.replace(/O/g, "0").replace(/[IL]/g, "1");
  if (s.length !== 16) return null;
  for (const c of s) if (!ALPHABET.includes(c)) return null;
  return s;
}

export function hashActivationToken(input: string): string {
  const norm = normalizeActivationToken(input);
  if (!norm) return "invalid";
  return createHmac("sha256", requireSecret("TOKEN_PEPPER")).update(norm).digest("hex");
}
