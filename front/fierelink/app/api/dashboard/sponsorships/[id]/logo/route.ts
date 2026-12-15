import { forwardFile } from "@/lib/api/files";
import { authHeaders } from "@/lib/session";

/** Organizers check a partner's logo before it is shown to the public. */
export async function GET(_: Request, { params }: RouteContext<"/api/dashboard/sponsorships/[id]/logo">) {
  const [{ id }, headers] = await Promise.all([params, authHeaders()]);
  if (!headers) return new Response(null, { status: 401 });
  return forwardFile(`/api/v1/sponsorships/${encodeURIComponent(id)}/logo`, headers);
}
