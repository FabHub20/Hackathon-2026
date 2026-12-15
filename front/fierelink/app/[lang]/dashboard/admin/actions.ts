"use server";

import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, toErrorState } from "@/lib/api/errors";
import { countries, legalIdTypes, locales } from "@/lib/enums";
import { checked, choice, secret, text } from "@/lib/form-data";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { organizerCall } from "@/lib/organizer-action";
import { authHeaders } from "@/lib/session";

const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function organizationBody(form: FormData) {
  const name = text(form, "name");
  const slug = text(form, "slug")?.toLowerCase();
  const country = choice(form, "country", countries);
  const fields: Record<string, string> = {};
  if (!name) fields.name = "missing";
  if (!slug) fields.slug = "missing";
  else if (!slugPattern.test(slug)) fields.slug = "string_pattern_mismatch";
  if (!country) fields.country = "missing";
  const legalIdType = choice(form, "legal_id_type", legalIdTypes) ?? null;
  return {
    fields,
    body: {
      name: name ?? "",
      slug: slug ?? "",
      country: country ?? "FR",
      default_locale: choice(form, "default_locale", locales) ?? "fr",
      legal_id_type: legalIdType,
      legal_id: legalIdType ? (text(form, "legal_id") ?? null) : null,
      federation: text(form, "federation") ?? null,
      address: text(form, "address") ?? null,
      bank_iban: text(form, "bank_iban")?.replace(/\s+/g, "").toUpperCase() ?? null,
    },
  };
}

export async function createOrganization(_: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = organizationBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) => api.POST("/api/v1/organizations", { headers, body }));
}

export async function updateOrganization(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = organizationBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/organizations/{organization_id}", {
      headers,
      params: { path: { organization_id: id } },
      body,
    }),
  );
}

export async function deleteOrganization(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/organizations/{organization_id}", {
      headers,
      params: { path: { organization_id: id } },
    }),
  );
}

function userFields(form: FormData) {
  const email = text(form, "email")?.toLowerCase();
  const fullName = text(form, "full_name");
  const fields: Record<string, string> = {};
  if (!email) fields.email = "missing";
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fields.email = "value_error";
  if (!fullName) fields.full_name = "missing";
  return {
    fields,
    body: {
      email: email ?? "",
      full_name: fullName ?? "",
      phone: text(form, "phone") ?? null,
      locale: choice(form, "locale", locales) ?? "fr",
      is_platform_admin: checked(form, "is_platform_admin"),
    },
  };
}

/** Creates the account with a first password the person changes later; then opens it. */
export async function createUser(locale: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = userFields(form);
  const password = secret(form, "password");
  if (password.length < 12) fields.password = "string_too_short";
  if (Object.keys(fields).length) return errorState("invalid", fields);
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { data, error, response } = await api.POST("/api/v1/users", {
    headers,
    body: { ...body, password },
  });
  if (!response.ok || !data) return toErrorState(response.status, error);
  const lang = isLocale(locale) ? locale : defaultLocale;
  redirect(`/${lang}/dashboard/admin/users/${data.id}`);
}

export async function updateUser(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = userFields(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/users/{user_id}", { headers, params: { path: { user_id: id } }, body }),
  );
}

export async function deactivateUser(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.POST("/api/v1/users/{user_id}/deactivate", { headers, params: { path: { user_id: id } } }),
  );
}

export async function reactivateUser(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.POST("/api/v1/users/{user_id}/reactivate", { headers, params: { path: { user_id: id } } }),
  );
}

/** GDPR erasure: the account is anonymized and leaves every association. */
export async function eraseUser(id: string, locale: string): Promise<ActionState> {
  const result = await organizerCall((headers) =>
    api.DELETE("/api/v1/users/{user_id}", { headers, params: { path: { user_id: id } } }),
  );
  if (result.status !== "success") return result;
  const lang = isLocale(locale) ? locale : defaultLocale;
  redirect(`/${lang}/dashboard/admin/users`);
}

export async function addMembership(userId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const organizationId = text(form, "organization_id");
  if (!organizationId) return errorState("invalid", { organization_id: "missing" });
  return organizerCall((headers) =>
    api.POST("/api/v1/organizations/{organization_id}/members", {
      headers,
      params: { path: { organization_id: organizationId } },
      body: { user_id: userId },
    }),
  );
}

export async function removeMembership(membershipId: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/memberships/{membership_id}", {
      headers,
      params: { path: { membership_id: membershipId } },
    }),
  );
}
