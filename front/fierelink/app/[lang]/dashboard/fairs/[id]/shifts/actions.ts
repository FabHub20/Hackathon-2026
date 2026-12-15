"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { shiftAssignmentStatuses } from "@/lib/enums";
import { fromLocalInput } from "@/lib/fair-time";
import { choice, decimal, integer, localizedText, text } from "@/lib/form-data";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { authHeaders } from "@/lib/session";

function shiftsPath(locale: string, fairId: string): string {
  return `/${isLocale(locale) ? locale : defaultLocale}/dashboard/fairs/${fairId}/shifts`;
}

function parseShift(form: FormData) {
  const title = localizedText(form, "title");
  const startsAt = fromLocalInput(text(form, "starts_at"));
  const endsAt = fromLocalInput(text(form, "ends_at"));
  const requiredCount = integer(form, "required_count");

  const errors: Record<string, string> = {};
  if (!title) errors.title_fr = "missing";
  if (!startsAt) errors.starts_at = "missing";
  if (!endsAt) errors.ends_at = "missing";
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) errors.ends_at = "ends_before_start";
  if (requiredCount === undefined) errors.required_count = "missing";
  else if (Number.isNaN(requiredCount)) errors.required_count = "int_parsing";
  else if (requiredCount < 1) errors.required_count = "greater_than_equal";

  return {
    errors,
    body: {
      title: title ?? {},
      starts_at: startsAt ?? "",
      ends_at: endsAt ?? "",
      required_count: requiredCount && !Number.isNaN(requiredCount) ? requiredCount : 1,
      zone_id: text(form, "zone_id") ?? null,
      program_event_id: text(form, "program_event_id") ?? null,
      required_skill_id: text(form, "required_skill_id") ?? null,
      contact_id: text(form, "contact_id") ?? null,
    },
  };
}

export async function createShift(
  fairId: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseShift(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { data, error, response } = await api.POST("/api/v1/fairs/{parent_id}/shifts", {
    headers,
    params: { path: { parent_id: fairId } },
    body,
  });
  if (!response.ok || !data) return toErrorState(response.status, error);
  redirect(`${shiftsPath(locale, fairId)}/${data.id}`);
}

export async function updateShift(shiftId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseShift(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.PATCH("/api/v1/shifts/{item_id}", {
    headers,
    params: { path: { item_id: shiftId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteShift(fairId: string, shiftId: string, locale: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/shifts/{item_id}", {
    headers,
    params: { path: { item_id: shiftId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  redirect(shiftsPath(locale, fairId));
}

export async function assignVolunteer(shiftId: string, userId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.POST("/api/v1/shifts/{parent_id}/shift-assignments", {
    headers,
    params: { path: { parent_id: shiftId } },
    body: { user_id: userId },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Organizers record the answer of someone who called, then who came and for how long. */
export async function updateAssignment(
  assignmentId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const status = choice(form, "status", shiftAssignmentStatuses);
  if (!status) return errorState("invalid", { status: "missing" });
  const { error, response } = await api.PATCH("/api/v1/shift-assignments/{item_id}", {
    headers,
    params: { path: { item_id: assignmentId } },
    body: { status, hours_done: decimal(form, "hours_done") ?? null },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function removeAssignment(assignmentId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/shift-assignments/{item_id}", {
    headers,
    params: { path: { item_id: assignmentId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function applySuggestions(
  fairId: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const keys = form.getAll("key").filter((key): key is string => typeof key === "string");
  if (keys.length === 0) return errorState("nothing_selected", { key: "nothing_selected" });
  const { error, response } = await api.POST("/api/v1/fairs/{fair_id}/shift-suggestions", {
    headers,
    params: { path: { fair_id: fairId } },
    body: { keys },
  });
  if (!response.ok) return toErrorState(response.status, error);
  redirect(shiftsPath(locale, fairId));
}
