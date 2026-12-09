import { NextResponse } from "next/server";
import { API_V1 } from "@/lib/api";
import { getActionAccessToken } from "@/lib/auth-dal";

export async function GET() {
  const token = await getActionAccessToken();
  if (!token) return NextResponse.json([], { status: 401 });

  const res = await fetch(`${API_V1}/auth/saved-items`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
