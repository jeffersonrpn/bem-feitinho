import { createHash, randomBytes, randomInt } from "node:crypto";

export const PAIRING_CODE_TTL_MS = 10 * 60 * 1000;

const PAIRING_CODE_DIGITS = 8;

export function generatePairingCode() {
  return String(randomInt(10 ** PAIRING_CODE_DIGITS)).padStart(
    PAIRING_CODE_DIGITS,
    "0",
  );
}

export function generateDeviceToken() {
  return randomBytes(32).toString("base64url");
}

/** Codes and tokens are stored only as hashes. */
export function hashCredential(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
