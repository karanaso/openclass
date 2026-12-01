import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { getEnv } from "@/lib/env";

const VERSION = "v1";
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const CONTEXT = "lessonlab:invite-token:v1";

export class SecretBoxError extends Error {
  constructor(message = "The encrypted value could not be read") {
    super(message);
    this.name = "SecretBoxError";
  }
}

function keyFor(secret: string): Buffer {
  return Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(secret, "utf8"),
      Buffer.alloc(0),
      Buffer.from(CONTEXT, "utf8"),
      KEY_LENGTH,
    ),
  );
}

export function encryptSecret(
  plaintext: string,
  secret: string = getEnv().AUTH_SECRET,
): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", keyFor(secret), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return [
    VERSION,
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptSecret(
  payload: string,
  secret: string = getEnv().AUTH_SECRET,
): string {
  const parts = payload.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new SecretBoxError();
  }
  const [, ivPart, tagPart, ciphertextPart] = parts;
  if (!ivPart || !tagPart || ciphertextPart === undefined) {
    throw new SecretBoxError();
  }

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      keyFor(secret),
      Buffer.from(ivPart, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextPart, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new SecretBoxError();
  }
}
