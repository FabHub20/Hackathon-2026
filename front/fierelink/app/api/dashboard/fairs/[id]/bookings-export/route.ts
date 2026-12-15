import type { NextRequest } from "next/server";

import { forwardFile } from "@/lib/api/files";
import { toLocale } from "@/lib/i18n/config";
import { authHeaders } from "@/lib/session";

/** The fair's bookings as a CSV file for a spreadsheet, in the organizer's language. */
export async function GET(request: NextRequest, { params }: RouteContext<"/api/dashboard/fairs/[id]/bookings-export">) {
  const [{ id }, headers] = await Promise.all([params, authHeaders()]);
  if (!headers) return new Response(null, { status: 401 });
  const locale = toLocale(request.nextUrl.searchParams.get("locale") ?? "");
  return forwardFile(`/api/v1/fairs/${encodeURIComponent(id)}/bookings/export?locale=${locale}`, headers);
}
