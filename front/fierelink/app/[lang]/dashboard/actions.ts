"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { registrationStatuses } from "@/lib/enums";
import { choice, text } from "@/lib/form-data";
import { toApiLocale, toLocale } from "@/lib/i18n/config";
import { authHeaders, endSession } from "@/lib/session";

export async function logout(locale: string): Promise<void> {
  await endSession();
  redirect(`/${toLocale(locale)}/login`);
}

/** Status and internal notes of an exhibitor's registration. */
export async function updateFollowUp(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const status = choice(form, "status", registrationStatuses);
  if (!status) return errorState("invalid", { status: "missing" });
  const { error, response } = await api.PATCH("/api/v1/registrations/{item_id}", {
    headers,
    params: { path: { item_id: id } },
    body: { status, notes: text(form, "notes") ?? null },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function markCallBack(id: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/registrations/{item_id}", {
    headers,
    params: { path: { item_id: id } },
    body: { status: "to_call_back" },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function setDocumentValidation(
  documentId: string,
  validated: boolean,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/registration-documents/{item_id}", {
    headers,
    params: { path: { item_id: documentId } },
    body: { validated_at: validated ? new Date().toISOString() : null },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function refuseDocument(documentId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/registration-documents/{item_id}", {
    headers,
    params: { path: { item_id: documentId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function requestMissingItems(
  registrationId: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const missingItems = text(form, "missing_items");
  if (!missingItems) return errorState("invalid", { missing_items: "missing" });
  const { data, error, response } = await api.POST(
    "/api/v1/registrations/{registration_id}/request-missing",
    {
      headers,
      params: { path: { registration_id: registrationId } },
      body: { missing_items: missingItems, locale: toApiLocale(locale) },
    },
  );
  if (!response.ok || !data) return toErrorState(response.status, error);
  refresh();
  return { status: "success", message: data.email_sent ? "sent" : "no_email" };
}

export async function suggestStandForRegistration(registrationId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.POST(
    "/api/v1/registrations/{registration_id}/suggest-stand",
    {
      headers,
      params: { path: { registration_id: registrationId } },
    },
  );
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function confirmStandForRegistration(
  registrationId: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const standId = text(form, "stand_id") ?? null;
  const { data, error, response } = await api.POST(
    "/api/v1/registrations/{registration_id}/confirm-stand",
    {
      headers,
      params: { path: { registration_id: registrationId } },
      body: { stand_id: standId, notify_exhibitor: true, locale: toApiLocale(locale) },
    },
  );
  if (!response.ok || !data) return toErrorState(response.status, error);
  refresh();
  return {
    status: "success",
    message: `${data.email_sent ? "sent" : "no_email"}:${data.stand_number}`,
  };
}

export async function unassignStand(registrationId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/registrations/{item_id}", {
    headers,
    params: { path: { item_id: registrationId } },
    body: { stand_id: null, stand_status: "unassigned" },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
