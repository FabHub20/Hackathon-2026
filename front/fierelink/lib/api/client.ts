import "server-only";

import { headers } from "next/headers";
import createClient from "openapi-fetch";

import type { paths } from "./schema";

export const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

// The API limits public forms per visitor, so it must see the visitor's address rather than this
// server's. The last hop of the chain is the one written by the proxy closest to this server; the
// API only trusts this header from the front end (uvicorn's forwarded-allow-ips).
async function fetchForVisitor(request: Request, init?: RequestInit): Promise<Response> {
  const visitor = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (visitor) request.headers.set("X-Forwarded-For", visitor);
  return fetch(request, init);
}

// Only the Next.js server calls the API: tokens and the API address never reach the browser.
// A custom fetch rather than a middleware: middlewares draw a random id, which prerendering refuses.
export const api = createClient<paths>({ baseUrl: API_URL, fetch: fetchForVisitor });
