import { NextResponse, type NextRequest } from "next/server";
import { API_V1 } from "@/lib/api";
import {
  ACCESS_REFRESH_BUFFER_MS,
  buildSessionPayload,
  CUSTOMER_SESSION_COOKIE,
  decryptSessionCookie,
  encryptSessionCookie,
  sanitizeRedirectPath,
  sessionCookieOptions,
} from "@/lib/auth-crypto";

const protectedPaths = ["/account"];
const guestOnlyPaths = ["/login", "/register"];

async function refreshSessionTokens(refreshToken: string) {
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
    return { accessToken: data.accessToken, refreshToken: data.refreshToken };
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const rawCookie = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
  let session = decryptSessionCookie(rawCookie);
  let refreshedEncryptedCookie: string | null = null;
  let shouldClearCookie = Boolean(rawCookie && !session);

  if (session && session.accessExpiresAt <= Date.now() + ACCESS_REFRESH_BUFFER_MS) {
    const refreshed = await refreshSessionTokens(session.refreshToken);
    if (refreshed) {
      session = buildSessionPayload(refreshed);
      refreshedEncryptedCookie = encryptSessionCookie(session);
    } else {
      session = null;
      shouldClearCookie = true;
    }
  }

  const isProtected = protectedPaths.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  const isGuestOnly = guestOnlyPaths.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  if (isProtected && !session) {
    const loginUrl = new URL("/login", request.nextUrl);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    const response = NextResponse.redirect(loginUrl);
    if (shouldClearCookie) response.cookies.delete(CUSTOMER_SESSION_COOKIE);
    return response;
  }

  if (isGuestOnly && session) {
    const target = sanitizeRedirectPath(request.nextUrl.searchParams.get("next"), "/account");
    const response = NextResponse.redirect(new URL(target, request.nextUrl));
    if (refreshedEncryptedCookie) {
      response.cookies.set(
        CUSTOMER_SESSION_COOKIE,
        refreshedEncryptedCookie,
        sessionCookieOptions(),
      );
    }
    return response;
  }

  if (refreshedEncryptedCookie) {
    request.cookies.set(CUSTOMER_SESSION_COOKIE, refreshedEncryptedCookie);
    const response = NextResponse.next({
      request: {
        headers: request.headers,
      },
    });
    response.cookies.set(
      CUSTOMER_SESSION_COOKIE,
      refreshedEncryptedCookie,
      sessionCookieOptions(),
    );
    return response;
  }

  const response = NextResponse.next();
  if (shouldClearCookie) {
    response.cookies.delete(CUSTOMER_SESSION_COOKIE);
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|admin(?:/.*)?|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
