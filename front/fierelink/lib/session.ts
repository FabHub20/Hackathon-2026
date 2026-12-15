import "server-only";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { api } from "./api/client";
import type { Locale } from "./i18n/config";
import { PUBLIC_APP_URL } from "./public-url";

const SESSION_COOKIE = "fl_session";

export const secureCookie = {
  httpOnly: true,
  sameSite: "lax",
  // Only enforce Secure when served over HTTPS (allows local HTTP Docker on localhost/LAN).
  secure: process.env.NODE_ENV === "production" && PUBLIC_APP_URL.startsWith("https://"),
  path: "/",
} as const;

export async function startSession(token: string, maxAgeSeconds: number): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, { ...secureCookie, maxAge: maxAgeSeconds });
}

export async function endSession(): Promise<void> {
  // Same path as when it was set, or the browser keeps the cookie (e.g. under a basePath).
  (await cookies()).delete({ name: SESSION_COOKIE, path: secureCookie.path });
}

export async function authHeaders(): Promise<{ Authorization: string } | undefined> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? { Authorization: `Bearer ${token}` } : undefined;
}

/** The logged-in organizer, or a redirect to the login page. */
export async function requireUser(locale: Locale) {
  const headers = await authHeaders();
  if (!headers) redirect(`/${locale}/login`);
  const { data, response } = await api.GET("/api/v1/auth/me", { headers });
  if (response.status === 401) redirect(`/${locale}/login`);
  if (!data) throw new Error(`Profile request failed with status ${response.status}`);
  return { user: data, headers };
}

/** Data of an organizer request: the login page once the session ended, not-found when out of reach. */
export function expectData<T>({ data, response }: { data?: T; response: Response }, locale: Locale): T {
  if (data !== undefined) return data;
  if (response.status === 401) redirect(`/${locale}/login`);
  if (response.status === 403 || response.status === 404) notFound();
  throw new Error(`API request failed with status ${response.status}`);
}
