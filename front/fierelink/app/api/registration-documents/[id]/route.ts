import { forwardFile } from "@/lib/api/files";
import { authHeaders } from "@/lib/session";

/** Organizers download exhibitor documents with their own session; the API checks access. */
export async function GET(_: Request, { params }: RouteContext<"/api/registration-documents/[id]">) {
  const [{ id }, headers] = await Promise.all([params, authHeaders()]);
  if (!headers) return new Response(null, { status: 401 });
  return forwardFile(`/api/v1/registration-documents/${encodeURIComponent(id)}/file`, headers);
}
