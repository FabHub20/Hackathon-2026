import "server-only";

import { notFound } from "next/navigation";

import { api } from "./client";

/** A published fair, or the not-found page. */
export async function getPublicFair(slug: string) {
  const { data, response } = await api.GET("/api/v1/public/fairs/{slug}", {
    params: { path: { slug } },
  });
  if (response.status === 404) notFound();
  if (!data) throw new Error(`Fair request failed with status ${response.status}`);
  return data;
}

/** Fairs open to the public, soonest first. */
export async function getPublicFairs() {
  const { data, response } = await api.GET("/api/v1/public/fairs");
  if (!data) throw new Error(`Fair list request failed with status ${response.status}`);
  return data;
}
