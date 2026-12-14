import { describe, expect, it } from "vitest";
import { generateActivationToken, hashActivationToken, normalizeActivationToken } from "@/lib/auth/activation-tokens";
import { hashPassword, passwordPolicyError, verifyPassword } from "@/lib/auth/password";
import { safeUrl, sanitizeRichText, toEmbedUrl } from "@/lib/sanitize";

describe("activation tokens", () => {
  it("generates NWG-XXXX-XXXX-XXXX-XXXX and never returns the raw token as hash", () => {
    const t = generateActivationToken();
    expect(t.token).toMatch(/^NWG-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
    expect(t.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(t.hash).not.toContain(t.token.replace(/-/g, "").slice(3));
    expect(t.hint).toHaveLength(4);
  });
  it("normalizes loose input (case, spaces, O→0, I/L→1, missing prefix)", () => {
    const t = generateActivationToken();
    const loose = t.token.toLowerCase().replace(/-/g, " ");
    expect(hashActivationToken(loose)).toBe(t.hash);
    expect(hashActivationToken(t.token.slice(4))).toBe(t.hash);
    expect(normalizeActivationToken("NWG-OOOO-IIII-LLLL-0000")).toBe("0000111111110000");
  });
  it("rejects malformed tokens", () => {
    expect(normalizeActivationToken("NWG-1234")).toBeNull();
    expect(normalizeActivationToken("NWG-UUUU-UUUU-UUUU-UUUU")).toBeNull();
    expect(hashActivationToken("garbage")).toBe("invalid");
  });
  it("produces unique tokens", () => {
    const set = new Set(Array.from({ length: 500 }, () => generateActivationToken().token));
    expect(set.size).toBe(500);
  });
});

describe("passwords", () => {
  it("hashes with salt and verifies", async () => {
    const a = await hashPassword("rahasia123");
    const b = await hashPassword("rahasia123");
    expect(a).not.toBe(b);
    expect(a).not.toContain("rahasia123");
    expect(await verifyPassword("rahasia123", a)).toBe(true);
    expect(await verifyPassword("rahasia124", a)).toBe(false);
  });
  it("enforces the password policy", () => {
    expect(passwordPolicyError("short1")).not.toBeNull();
    expect(passwordPolicyError("onlyletters")).not.toBeNull();
    expect(passwordPolicyError("letters123")).toBeNull();
  });
});

describe("rich text sanitizing", () => {
  it("strips scripts, event handlers and javascript: URLs", () => {
    const out = sanitizeRichText(`<p onclick="x()">Hi<script>alert(1)</script></p><a href="javascript:alert(1)">x</a><img src=x onerror=alert(1)>`);
    expect(out).not.toMatch(/script|onclick|onerror|javascript:/i);
    expect(out).toContain("Hi");
  });
  it("keeps basic formatting", () => {
    expect(sanitizeRichText("<h2>T</h2><p><strong>b</strong></p><ul><li>x</li></ul>")).toContain("<strong>b</strong>");
  });
  it("only allows http(s)/relative URLs", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("data:text/html,x")).toBeNull();
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a");
  });
  it("converts YouTube links to privacy embeds and rejects unknown hosts", () => {
    expect(toEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toMatch(/youtube(-nocookie)?\.com\/embed\/dQw4w9WgXcQ/);
    expect(toEmbedUrl("https://evil.example.com/embed")).toBeNull();
  });
});
