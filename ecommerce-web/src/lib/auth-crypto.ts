import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const CUSTOMER_SESSION_COOKIE = "wildwood_customer_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ACCESS_REFRESH_BUFFER_MS = 30 * 1000;

export type CustomerSessionPayload = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
};

let cachedSecret: Buffer | null = null;
let warnedMissingSecret = false;

function getEncryptionKey(): Buffer {
  if (cachedSecret) return cachedSecret;

  const secret = process.env.AUTH_SESSION_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SESSION_SECRET must be configured in production.");
    }
    if (!warnedMissingSecret) {
      warnedMissingSecret = true;
      console.warn("AUTH_SESSION_SECRET is not set; using an ephemeral development fallback.");
    }
    cachedSecret = createHash("sha256")
      .update("wildwood-dev-session-secret-change-me")
      .digest();
    return cachedSecret;
  }

  cachedSecret = createHash("sha256").update(secret).digest();
  return cachedSecret;
}

export function encryptSessionCookie(payload: CustomerSessionPayload): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, ciphertext]).toString("base64url");
}

export function decryptSessionCookie(token: string | undefined): CustomerSessionPayload | null {
  if (!token) return null;
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length <= 28) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(decrypted) as Partial<CustomerSessionPayload>;
    if (
      typeof parsed.accessToken !== "string" ||
      !parsed.accessToken ||
      typeof parsed.refreshToken !== "string" ||
      !parsed.refreshToken ||
      typeof parsed.accessExpiresAt !== "number"
    ) {
      return null;
    }
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      accessExpiresAt: parsed.accessExpiresAt,
    };
  } catch {
    return null;
  }
}

export function getJwtExpMs(jwt: string): number {
  try {
    const parts = jwt.split(".");
    if (parts.length !== 3) return Date.now() + 10 * 60 * 1000;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as { exp?: number };
    if (typeof payload.exp === "number") return payload.exp * 1000;
  } catch {
    // Fallback to conservative 10-minute window if JWT payload cannot be decoded.
  }
  return Date.now() + 10 * 60 * 1000;
}

export function buildSessionPayload(tokens: {
  accessToken: string;
  refreshToken: string;
}): CustomerSessionPayload {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    accessExpiresAt: getJwtExpMs(tokens.accessToken),
  };
}

export function sessionCookieOptions(expires?: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expires ?? new Date(Date.now() + SESSION_TTL_MS),
  };
}

export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/account",
): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}
