import { NextResponse } from "next/server";
import { API_V1 } from "@/lib/api";
import { getActionAccessToken } from "@/lib/auth-dal";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const token = await getActionAccessToken();
  if (!token) return NextResponse.json({ message: "Unauthorised" }, { status: 401 });

  const { id } = await params;
  const res = await fetch(`${API_V1}/auth/saved-items/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
