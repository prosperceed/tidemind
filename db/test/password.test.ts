import { describe, expect, it } from "vitest";
import { AdminPasswordSchema } from "@tidemind/schemas";
import { generateTemporaryPassword, hashPassword, verifyPassword } from "../src/password";

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const hash = await hashPassword("correct horse battery 42");
    expect(hash).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(await verifyPassword("correct horse battery 42", hash)).toBe(true);
    expect(await verifyPassword("correct horse battery 43", hash)).toBe(false);
  });

  it("salts every hash", async () => {
    expect(await hashPassword("same password 1")).not.toBe(await hashPassword("same password 1"));
  });

  it("never matches malformed stored values", async () => {
    expect(await verifyPassword("anything", "plaintext")).toBe(false);
    expect(await verifyPassword("anything", "scrypt$1$2$3$c2FsdA==$c2hvcnQ=")).toBe(false);
  });
});

describe("generateTemporaryPassword", () => {
  it("meets the admin password policy and does not repeat", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i += 1) {
      const password = generateTemporaryPassword();
      expect(AdminPasswordSchema.safeParse(password).success).toBe(true);
      expect(password).toMatch(/^[A-Za-z2-9]{5}(-[A-Za-z2-9]{5}){3}$/);
      seen.add(password);
    }
    expect(seen.size).toBe(50);
  });
});
