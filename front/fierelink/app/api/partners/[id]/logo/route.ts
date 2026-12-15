import { forwardFile } from "@/lib/api/files";

export async function GET(_: Request, { params }: RouteContext<"/api/partners/[id]/logo">) {
  const { id } = await params;
  return forwardFile(`/api/v1/public/partners/${encodeURIComponent(id)}/logo`);
}
