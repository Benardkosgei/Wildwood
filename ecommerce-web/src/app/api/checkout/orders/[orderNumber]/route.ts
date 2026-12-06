import { NextResponse } from "next/server";
import { API_V1 } from "@/lib/api";
import { getActionAccessToken } from "@/lib/auth-dal";

export async function GET(
  request: Request,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const { orderNumber } = await context.params;
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  const accessToken = await getActionAccessToken();
  const headers: Record<string, string> = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  try {
    const response = await fetch(
      `${API_V1}/checkout/orders/${encodeURIComponent(orderNumber)}${query}`,
      { headers, cache: "no-store" },
    );
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ message: "Unable to load order status." }, { status: 502 });
  }
}
