import { cookies } from "next/headers";
import { API_V1 } from "@/lib/api";
import {
  buildSessionPayload,
  CUSTOMER_SESSION_COOKIE,
  decryptSessionCookie,
  encryptSessionCookie,
  sessionCookieOptions,
  type CustomerSessionPayload,
} from "@/lib/auth-crypto";

export async function readCustomerSession(): Promise<CustomerSessionPayload | null> {
  const cookieStore = await cookies();
  return decryptSessionCookie(cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value);
}

export async function writeCustomerSession(tokens: {
  accessToken: string;
  refreshToken: string;
}) {
  const payload = buildSessionPayload(tokens);
  const encrypted = encryptSessionCookie(payload);
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_SESSION_COOKIE, encrypted, sessionCookieOptions());
  return payload;
}

export async function clearCustomerSession() {
  const cookieStore = await cookies();
  cookieStore.delete(CUSTOMER_SESSION_COOKIE);
}

export async function refreshBackendSession(refreshToken: string) {
  try {
    const response = await fetch(`${API_V1}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      accessToken?: string;
      refreshToken?: string;
    };
    if (!data.accessToken || !data.refreshToken) return null;
    return {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    };
  } catch {
    return null;
  }
}
