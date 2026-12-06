import { NextResponse } from "next/server";
import { API_V1 } from "@/lib/api";
import { getActionAccessToken } from "@/lib/auth-dal";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const order = searchParams.get("order") ?? "";
  const token = searchParams.get("token") ?? "";
  const sessionId = searchParams.get("session_id") ?? "";

  const accessToken = await getActionAccessToken();
  const headers: Record<string, string> = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const params = new URLSearchParams({ order, session_id: sessionId });
  if (token) params.set("token", token);

  try {
    const response = await fetch(`${API_V1}/checkout/card/verify?${params.toString()}`, {
      headers,
      cache: "no-store",
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to verify card payment." }, { status: 502 });
  }
}
