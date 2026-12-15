"use server";

import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, toErrorState } from "@/lib/api/errors";
import { secret, text } from "@/lib/form-data";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { startSession } from "@/lib/session";

/** Only paths of this site, in the visitor's language, so a link cannot send people elsewhere. */
function safeNext(locale: string, next: string): string {
  const prefix = `/${isLocale(locale) ? locale : defaultLocale}/`;
  return next.startsWith(prefix) ? next : `${prefix}dashboard`;
}

export async function login(
  locale: string,
  next: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { data, error, response } = await api.POST("/api/v1/auth/login", {
    body: { email: text(form, "email") ?? "", password: secret(form, "password") },
  });
  if (!data) return toErrorState(response.status, error);
  await startSession(data.access_token, data.expires_in);
  redirect(safeNext(locale, next));
}
