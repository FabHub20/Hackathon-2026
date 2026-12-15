import { forwardFile } from "@/lib/api/files";

export async function GET(_: Request, { params }: RouteContext<"/api/fairs/[slug]/cover">) {
  const { slug } = await params;
  return forwardFile(`/api/v1/public/fairs/${encodeURIComponent(slug)}/cover-image`);
}
