import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, SecretBoxError } from "@/server/auth/secret-box";

const SECRET = "a".repeat(40);

describe("secret box", () => {
  it("round-trips a token", () => {
    const token = "invite_token_ABC123";
    const encrypted = encryptSecret(token, SECRET);
    expect(encrypted).not.toContain(token);
    expect(decryptSecret(encrypted, SECRET)).toBe(token);
  });

  it("uses a fresh IV for every encryption", () => {
    expect(encryptSecret("same-token", SECRET)).not.toBe(encryptSecret("same-token", SECRET));
  });

  it("rejects tampered ciphertext", () => {
    const encrypted = encryptSecret("invite-token", SECRET);
    const parts = encrypted.split(".");
    const data = parts[3];
    const flipped = `${data[0] === "A" ? "B" : "A"}${data.slice(1)}`;
    const tampered = [parts[0], parts[1], parts[2], flipped].join(".");
    expect(() => decryptSecret(tampered, SECRET)).toThrow(SecretBoxError);
  });

  it("rejects a different secret", () => {
    const encrypted = encryptSecret("invite-token", SECRET);
    expect(() => decryptSecret(encrypted, "b".repeat(40))).toThrow(SecretBoxError);
  });

  it("rejects malformed values", () => {
    expect(() => decryptSecret("not-a-secret-box-value", SECRET)).toThrow(SecretBoxError);
    expect(() => decryptSecret("v2.a.b.c", SECRET)).toThrow(SecretBoxError);
  });
});
