// Values shared by the local services and the tests. None of them is a secret:
// they only exist on the local machine while the tests run.
import { createHmac } from "node:crypto";

export const SITE_PORT = 3900;
export const SITE_URL = `http://127.0.0.1:${SITE_PORT}`;
export const SUPABASE_PORT = 54321;
export const POSTGREST_PORT = 3901;
export const DATABASE = "bem_feitinho_e2e";
export const JWT_SECRET = "local-tests-only-secret-with-32-characters";
export const DEVICE_BINARY = "e2e/.build/device";

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signature(content) {
  return createHmac("sha256", JWT_SECRET).update(content).digest("base64url");
}

/** @param {{ role: string, sub?: string }} claims */
export function signToken(claims) {
  const content = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ exp: 4_102_444_800, ...claims })}`;
  return `${content}.${signature(content)}`;
}

/** @param {string | undefined} token */
export function readToken(token) {
  const [header, payload, sign] = (token ?? "").split(".");
  if (!sign || signature(`${header}.${payload}`) !== sign) {
    return undefined;
  }
  return JSON.parse(Buffer.from(payload, "base64url").toString());
}
