import { API_URL } from "@/lib/api/client";

// Klarna's status callbacks reach the public site; only the Next.js server can reach the API.
// The API ignores what the body claims and reads the session again from Klarna.
const MAX_BODY = 16 * 1024;

export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  if (body.length > MAX_BODY) return new Response(null, { status: 413 });
  const upstream = await fetch(`${API_URL}/api/v1/public/payments/klarna/notifications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  // A 5xx asks Klarna to retry; anything else is acknowledged.
  return new Response(null, { status: upstream.status >= 500 ? 502 : 204 });
}
