import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
process.env.ADMIN_JWT_SECRET = "test-admin-jwt-secret-at-least-32-characters-long";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/telegram", () => ({
  notifyTelegram: vi.fn().mockResolvedValue(true),
  escapeHtml: (s: string) => s,
}));

import {
  generate6DigitCode,
  hashOtpCode,
  signTelegramOtpToken,
  verifyTelegramOtpToken,
} from "./adminTelegramKey";

describe("adminTelegramKey 6-digit OTP", () => {
  const TEST_SECRET = "test-admin-jwt-secret-at-least-32-characters-long";

  beforeEach(() => {
    vi.stubEnv("ADMIN_JWT_SECRET", TEST_SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("generate6DigitCode generates exactly 6 digits", () => {
    for (let i = 0; i < 20; i++) {
      const code = generate6DigitCode();
      expect(code).toMatch(/^\d{6}$/);
      const num = parseInt(code, 10);
      expect(num).toBeGreaterThanOrEqual(100000);
      expect(num).toBeLessThan(1000000);
    }
  });

  it("hashOtpCode hashes code with SHA-256", () => {
    const code = "123456";
    const hash1 = hashOtpCode(code);
    const hash2 = hashOtpCode(" 123456 ");
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
  });

  it("signTelegramOtpToken and verifyTelegramOtpToken work correctly", () => {
    const code = "789123";
    const codeHash = hashOtpCode(code);
    const token = signTelegramOtpToken({
      adminId: "admin-1",
      email: "admin@example.com",
      codeHash,
    });

    const verified = verifyTelegramOtpToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.adminId).toBe("admin-1");
    expect(verified?.email).toBe("admin@example.com");
    expect(verified?.codeHash).toBe(codeHash);
  });

  it("verifyTelegramOtpToken returns null for invalid or tampered tokens", () => {
    expect(verifyTelegramOtpToken("invalid.jwt.token")).toBeNull();
    expect(verifyTelegramOtpToken("")).toBeNull();
  });
});
