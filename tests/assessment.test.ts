import { describe, expect, it } from "vitest";
import { isPastDeadline, normalizeAnswer } from "@/app/student/_lib/assessment";

describe("assessment helpers", () => {
  it("normalizes fill-in answers (case, spacing, punctuation at ends)", () => {
    expect(normalizeAnswer("  Meet ")).toBe(normalizeAnswer("meet"));
    expect(normalizeAnswer("New   York")).toBe(normalizeAnswer("new york"));
  });
  it("applies deadline with grace period", () => {
    const now = new Date("2026-01-01T10:00:00Z");
    expect(isPastDeadline({ deadlineAt: null }, now)).toBe(false);
    expect(isPastDeadline({ deadlineAt: new Date("2026-01-01T09:59:59Z") }, now, 0)).toBe(true);
    expect(isPastDeadline({ deadlineAt: new Date("2026-01-01T09:59:59Z") }, now, 30_000)).toBe(false);
  });
});
