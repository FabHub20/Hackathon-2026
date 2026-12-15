import "server-only";

import { API_URL } from "./client";

// Headers the API sets on files: type, download name, and no sniffing or shared caching.
const FORWARDED = ["content-type", "content-length", "content-disposition", "cache-control", "x-content-type-options"];

/** Stream a file from the API to the browser, keeping its safety headers. */
export async function forwardFile(path: string, headers?: HeadersInit): Promise<Response> {
  const upstream = await fetch(`${API_URL}${path}`, { headers });
  if (!upstream.ok) return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
  const forwarded = new Headers();
  for (const name of FORWARDED) {
    const value = upstream.headers.get(name);
    if (value) forwarded.set(name, value);
  }
  return new Response(upstream.body, { status: 200, headers: forwarded });
}

/** Send a multipart form to the API; returns the status and the parsed JSON body, if any. */
export async function sendForm(
  method: "POST" | "PUT",
  path: string,
  body: FormData,
  headers: Record<string, string>,
): Promise<{ status: number; ok: boolean; json: unknown }> {
  const response = await fetch(`${API_URL}${path}`, { method, body, headers });
  const isJson = response.headers.get("content-type")?.includes("application/json") ?? false;
  return { status: response.status, ok: response.ok, json: isJson ? await response.json() : undefined };
}
