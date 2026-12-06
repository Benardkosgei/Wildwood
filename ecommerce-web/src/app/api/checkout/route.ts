import { NextResponse } from "next/server";
import { API_V1 } from "@/lib/api";
import { getActionAccessToken } from "@/lib/auth-dal";

export async function GET() {
  try {
    const response = await fetch(`${API_V1}/checkout/methods`, { cache: "no-store" });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json(
      { message: "Unable to load checkout payment methods." },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid checkout request body." }, { status: 400 });
  }

  const accessToken = await getActionAccessToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  try {
    const response = await fetch(`${API_V1}/checkout`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json(
      { message: "Unable to complete checkout right now." },
      { status: 502 },
    );
  }
}
