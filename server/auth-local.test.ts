import { describe, expect, it } from "vitest";
import { localOpenId, normalizeEmail } from "./auth-local";

describe("local account identity", () => {
  it("normalizes email and creates bounded deterministic identity keys", () => {
    const longEmail = `${"a".repeat(250)}@example.org`;
    const id = localOpenId(longEmail);
    expect(normalizeEmail(" USER@Example.org ")).toBe("user@example.org");
    expect(id).toMatch(/^local:[A-Za-z0-9_-]{43}$/);
    expect(id.length).toBeLessThanOrEqual(64);
    expect(localOpenId(longEmail)).toBe(id);
  });
});
