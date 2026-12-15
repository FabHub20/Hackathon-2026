import { forwardFile } from "@/lib/api/files";
import { authHeaders } from "@/lib/session";

/** Organizers preview cover images even while the fair is still a draft. */
export async function GET(_: Request, { params }: RouteContext<"/api/dashboard/fairs/[id]/cover">) {
  const [{ id }, headers] = await Promise.all([params, authHeaders()]);
  if (!headers) return new Response(null, { status: 401 });
  return forwardFile(`/api/v1/fairs/${encodeURIComponent(id)}/cover-image`, headers);
}
