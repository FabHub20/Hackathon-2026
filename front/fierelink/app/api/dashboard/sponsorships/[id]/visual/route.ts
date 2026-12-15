import { forwardFile } from "@/lib/api/files";
import { authHeaders } from "@/lib/session";

/** The booklet visual, downloaded by organizers to check it and send it to the printer. */
export async function GET(_: Request, { params }: RouteContext<"/api/dashboard/sponsorships/[id]/visual">) {
  const [{ id }, headers] = await Promise.all([params, authHeaders()]);
  if (!headers) return new Response(null, { status: 401 });
  return forwardFile(`/api/v1/sponsorships/${encodeURIComponent(id)}/visual`, headers);
}
