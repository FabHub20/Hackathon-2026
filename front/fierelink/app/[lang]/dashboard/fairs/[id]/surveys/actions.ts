"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { fromLocalInput } from "@/lib/datetime";
import { surveyStatuses } from "@/lib/enums";
import { choice, localizedText, text } from "@/lib/form-data";
import { authHeaders } from "@/lib/session";

function parseSurvey(form: FormData) {
  const title = localizedText(form, "title");
  const slug = text(form, "public_slug");
  const opensAt = text(form, "opens_at");
  const closesAt = text(form, "closes_at");
  const opens = opensAt ? fromLocalInput(opensAt) : undefined;
  const closes = closesAt ? fromLocalInput(closesAt) : undefined;
  const errors: Record<string, string> = {};
  if (!title?.fr) errors.title_fr = "missing";
  if (!slug) errors.public_slug = "missing";
  if (opensAt && !opens) errors.opens_at = "invalid";
  if (closesAt && !closes) errors.closes_at = "invalid";
  if (opens && closes && closes <= opens) errors.closes_at = "ends_before_start";
  return {
    errors,
    body: {
      title: title ?? {},
      public_slug: slug ?? "",
      status: choice(form, "status", surveyStatuses) ?? "draft",
      opens_at: opens ?? null,
      closes_at: closes ?? null,
    },
  };
}

/** New survey of the fair; a template's questions are copied by the API. */
export async function createSurvey(fairId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseSurvey(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.POST("/api/v1/fairs/{parent_id}/surveys", {
    headers,
    params: { path: { parent_id: fairId } },
    body: { ...body, template_id: text(form, "template_id") ?? null },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateSurvey(surveyId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseSurvey(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.PATCH("/api/v1/surveys/{item_id}", {
    headers,
    params: { path: { item_id: surveyId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteSurvey(surveyId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/surveys/{item_id}", {
    headers,
    params: { path: { item_id: surveyId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Create a template when `templateId` is null, update it otherwise. */
export async function saveTemplate(
  organizationId: string,
  templateId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const name = text(form, "name");
  if (!name) return errorState("invalid", { name: "missing" });
  const body = { name, description: text(form, "description") ?? null };
  const { error, response } = templateId
    ? await api.PATCH("/api/v1/survey-templates/{item_id}", {
        headers,
        params: { path: { item_id: templateId } },
        body,
      })
    : await api.POST("/api/v1/organizations/{parent_id}/survey-templates", {
        headers,
        params: { path: { parent_id: organizationId } },
        body,
      });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteTemplate(templateId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/survey-templates/{item_id}", {
    headers,
    params: { path: { item_id: templateId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
