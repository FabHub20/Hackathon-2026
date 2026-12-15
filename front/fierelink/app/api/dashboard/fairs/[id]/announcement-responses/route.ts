import { NextResponse } from "next/server";

import { API_URL } from "@/lib/api/client";
import { authHeaders } from "@/lib/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const headers = await authHeaders();
  if (!headers) {
    return NextResponse.json({ detail: "unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const response = await fetch(
    `${API_URL}/api/v1/fairs/${encodeURIComponent(id)}/announcements/responses`,
    { headers, cache: "no-store" },
  );
  const body = await response.text();
  return new NextResponse(body, {
    status: response.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
