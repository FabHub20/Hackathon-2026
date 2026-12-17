"use server";

import { api } from "@/lib/api/client";
import { authHeaders } from "@/lib/session";
import type { Snapshot } from "./geometry";

export async function saveMetric(site: string, body: Snapshot) {
  const headers = await authHeaders();
  if (!headers) return { status: 401 };
  const { data, response } = await api.PUT("/api/v1/sites/{site_id}/metric-plan", {
    headers,
    params: { path: { site_id: site } },
    body,
  });
  return { status: response.status, revision: data?.revision };
}
