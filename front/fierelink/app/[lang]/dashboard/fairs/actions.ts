"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { sendForm } from "@/lib/api/files";
import { fairStatuses } from "@/lib/enums";
import { choice, decimal, file, localizedText, text } from "@/lib/form-data";
import { toLocale } from "@/lib/i18n/config";
import { authHeaders } from "@/lib/session";

function optionalInt(form: FormData, name: string): number | undefined {
  const raw = text(form, name);
  if (!raw) return undefined;
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? Number.NaN : parsed;
}

function parseFairBody(form: FormData) {
  const name = localizedText(form, "name");
  const slug = text(form, "slug");
  const startDate = text(form, "start_date");
  const endDate = text(form, "end_date");
  const status = choice(form, "status", fairStatuses) ?? "draft";
  const edition = optionalInt(form, "edition");
  const expectedAttendance = optionalInt(form, "expected_attendance");
  const actualAttendance = optionalInt(form, "actual_attendance");

  const errors: Record<string, string> = {};
  if (!name) errors.name_fr = "missing";
  if (!slug) errors.slug = "missing";
  if (!startDate) errors.start_date = "missing";
  if (!endDate) errors.end_date = "missing";
  if (edition !== undefined && Number.isNaN(edition)) errors.edition = "int_parsing";
  if (expectedAttendance !== undefined && Number.isNaN(expectedAttendance)) {
    errors.expected_attendance = "int_parsing";
  }
  if (actualAttendance !== undefined && Number.isNaN(actualAttendance)) {
    errors.actual_attendance = "int_parsing";
  }

  return {
    errors,
    body: {
      name: name ?? {},
      slug: slug ?? "",
      description: localizedText(form, "description") ?? null,
      edition: edition !== undefined && !Number.isNaN(edition) ? edition : null,
      start_date: startDate ?? "",
      end_date: endDate ?? "",
      expected_attendance:
        expectedAttendance !== undefined && !Number.isNaN(expectedAttendance)
          ? expectedAttendance
          : null,
      actual_attendance:
        actualAttendance !== undefined && !Number.isNaN(actualAttendance) ? actualAttendance : null,
      status,
      registration_deadline: text(form, "registration_deadline") ?? null,
    },
  };
}

export async function createFair(
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const organizationId = text(form, "organization_id");
  const parsed = parseFairBody(form);
  if (!organizationId) parsed.errors.organization_id = "missing";
  if (Object.keys(parsed.errors).length > 0) return errorState("invalid", parsed.errors);

  const { data, error, response } = await api.POST("/api/v1/organizations/{parent_id}/fairs", {
    headers,
    params: { path: { parent_id: organizationId! } },
    body: parsed.body,
  });
  if (!response.ok || !data) return toErrorState(response.status, error);
  redirect(`/${toLocale(locale)}/dashboard/fairs/${data.id}/settings`);
}

export async function updateFair(
  fairId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const parsed = parseFairBody(form);
  if (Object.keys(parsed.errors).length > 0) return errorState("invalid", parsed.errors);

  const { error, response } = await api.PATCH("/api/v1/fairs/{item_id}", {
    headers,
    params: { path: { item_id: fairId } },
    body: parsed.body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function uploadFairCover(
  fairId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const picked = file(form, "file");
  if (!picked) return errorState("invalid", { file: "missing" });
  const payload = new FormData();
  payload.set("file", picked);
  const result = await sendForm(
    "PUT",
    `/api/v1/fairs/${encodeURIComponent(fairId)}/cover-image`,
    payload,
    headers,
  );
  if (!result.ok) return toErrorState(result.status, result.json);
  refresh();
  return success;
}

export async function deleteFairCover(fairId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/fairs/{fair_id}/cover-image", {
    headers,
    params: { path: { fair_id: fairId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function saveFairPricing(
  fairId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const baseFee = decimal(form, "base_fee");
  const baseMeters = decimal(form, "base_meters");
  const extraMeterFee = decimal(form, "extra_meter_fee");
  const electricityFee = decimal(form, "electricity_fee") ?? "0";
  const entryFee = decimal(form, "entry_fee") ?? "0";
  const fields: Record<string, string> = {};
  if (!baseFee) fields.base_fee = "missing";
  if (!baseMeters) fields.base_meters = "missing";
  if (!extraMeterFee) fields.extra_meter_fee = "missing";
  if (Object.keys(fields).length > 0) return errorState("invalid", fields);

  const { error, response } = await api.PUT("/api/v1/fairs/{fair_id}/pricing", {
    headers,
    params: { path: { fair_id: fairId } },
    body: {
      base_fee: baseFee!,
      base_meters: baseMeters!,
      extra_meter_fee: extraMeterFee!,
      electricity_fee: electricityFee,
      entry_fee: entryFee,
      payment_cashing_date: text(form, "payment_cashing_date") ?? null,
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function createSite(
  fairId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const name = text(form, "name");
  if (!name) return errorState("invalid", { name: "missing" });
  const { error, response } = await api.POST("/api/v1/fairs/{parent_id}/sites", {
    headers,
    params: { path: { parent_id: fairId } },
    body: {
      name,
      address: text(form, "address") ?? null,
      latitude: decimal(form, "latitude") ?? null,
      longitude: decimal(form, "longitude") ?? null,
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateSite(
  siteId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const name = text(form, "name");
  if (!name) return errorState("invalid", { name: "missing" });
  const { error, response } = await api.PATCH("/api/v1/sites/{item_id}", {
    headers,
    params: { path: { item_id: siteId } },
    body: {
      name,
      address: text(form, "address") ?? null,
      latitude: decimal(form, "latitude") ?? null,
      longitude: decimal(form, "longitude") ?? null,
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteSite(siteId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/sites/{item_id}", {
    headers,
    params: { path: { item_id: siteId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
