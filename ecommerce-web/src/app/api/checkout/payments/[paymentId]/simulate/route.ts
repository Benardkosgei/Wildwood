import { NextResponse } from "next/server";
import { API_V1 } from "@/lib/api";
import { getActionAccessToken } from "@/lib/auth-dal";

export async function POST(
  request: Request,
  context: { params: Promise<{ paymentId: string }> },
) {
  const { paymentId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid simulation request." }, { status: 400 });
  }

  const accessToken = await getActionAccessToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    const response = await fetch(
      `${API_V1}/checkout/payments/${encodeURIComponent(paymentId)}/simulate`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to simulate payment." }, { status: 502 });
  }
}
