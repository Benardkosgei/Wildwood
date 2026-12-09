import { type NextRequest, NextResponse } from "next/server";
import { writeCustomerSession } from "@/lib/auth-session";
import { sanitizeRedirectPath } from "@/lib/auth-crypto";

const HANDOFF_COOKIE = "wildwood_oauth_handoff";

/**
 * Reads the short-lived HttpOnly handoff cookie set by the backend OAuth callback,
 * writes the real encrypted session cookie, clears the handoff, then redirects.
 *
 * Tokens are never exposed in the URL — they travel only via HttpOnly cookies.
 */
export async function GET(request: NextRequest) {
  const raw = request.cookies.get(HANDOFF_COOKIE)?.value;

  if (!raw) {
    return NextResponse.redirect(new URL("/login?error=google_failed", request.url));
  }

  let accessToken: string;
  let refreshToken: string;
  let next: string | undefined;

  try {
    const payload = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as {
      accessToken?: string;
      refreshToken?: string;
      next?: string;
    };
    if (!payload.accessToken || !payload.refreshToken) throw new Error("missing tokens");
    accessToken = payload.accessToken;
    refreshToken = payload.refreshToken;
    next = payload.next;
  } catch {
    const response = NextResponse.redirect(new URL("/login?error=google_failed", request.url));
    response.cookies.delete(HANDOFF_COOKIE);
    return response;
  }

  try {
    await writeCustomerSession({ accessToken, refreshToken });
  } catch {
    const response = NextResponse.redirect(new URL("/login?error=google_failed", request.url));
    response.cookies.delete(HANDOFF_COOKIE);
    return response;
  }

  const nextPath = sanitizeRedirectPath(next, "/account");
  const response = NextResponse.redirect(new URL(nextPath, request.url));

  // Clear the handoff cookie — it was single-use
  response.cookies.set(HANDOFF_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });

  return response;
}
