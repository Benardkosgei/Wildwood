import { NextResponse } from "next/server";
import { API_V1 } from "@/lib/api";
import { getActionAccessToken } from "@/lib/auth-dal";
import { clearCustomerSession } from "@/lib/auth-session";

export async function GET() {
  const accessToken = await getActionAccessToken();
  if (!accessToken) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  try {
    const response = await fetch(`${API_V1}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) {
      if (response.status === 401) {
        await clearCustomerSession();
      }
      return NextResponse.json({ authenticated: false, user: null });
    }
    const profile = (await response.json()) as {
      email: string;
      firstName: string | null;
      lastName: string | null;
    };
    return NextResponse.json({
      authenticated: true,
      user: {
        email: profile.email,
        firstName: profile.firstName,
        lastName: profile.lastName,
      },
    });
  } catch {
    return NextResponse.json({ authenticated: false, user: null });
  }
}
