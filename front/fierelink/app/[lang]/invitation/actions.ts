"use server";

import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, toErrorState } from "@/lib/api/errors";
import { checked, secret, text } from "@/lib/form-data";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { authHeaders, startSession } from "@/lib/session";

const dashboard = (locale: string) => `/${isLocale(locale) ? locale : defaultLocale}/dashboard`;

/** Creates the organizer account, opens its session and shows the dashboard. */
export async function acceptInvitation(locale: string, _: ActionState, form: FormData): Promise<ActionState> {
  const password = secret(form, "password");
  if (password !== secret(form, "password_confirm")) {
    return errorState("invalid", { password_confirm: "password_mismatch" });
  }
  if (!checked(form, "consent")) return errorState("invalid", { consent: "literal_error" });
  const { data, error, response } = await api.POST("/api/v1/auth/invitations/accept", {
    body: {
      token: text(form, "token") ?? "",
      full_name: text(form, "full_name") ?? "",
      email: text(form, "email"),
      password,
      consent: true,
    },
  });
  if (!data) return toErrorState(response.status, error);
  await startSession(data.access_token, data.expires_in);
  redirect(dashboard(locale));
}

/** Adds the organization to the account already logged in. */
export async function joinInvitation(locale: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.POST("/api/v1/auth/invitations/join", {
    headers,
    body: { token: text(form, "token") ?? "" },
  });
  if (!response.ok) return toErrorState(response.status, error);
  redirect(dashboard(locale));
}
