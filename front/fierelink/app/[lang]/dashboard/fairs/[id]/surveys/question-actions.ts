"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { questionTypes, statKeys } from "@/lib/enums";
import { checked, choice, localizedText, text } from "@/lib/form-data";
import { authHeaders } from "@/lib/session";

/** Questions belong either to a fair's survey or to a reusable template. */
export type QuestionOwner = { kind: "survey" | "template"; id: string };

/** Create a question when `questionId` is null, update it otherwise. */
export async function saveQuestion(
  owner: QuestionOwner,
  questionId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const label = localizedText(form, "label");
  const type = choice(form, "type", questionTypes);
  const position = Number(text(form, "position") ?? "0");
  const errors: Record<string, string> = {};
  if (!label?.fr) errors.label_fr = "missing";
  if (!type) errors.type = "missing";
  if (!Number.isInteger(position) || position < 0) errors.position = "int_parsing";
  if (!label?.fr || !type || Object.keys(errors).length > 0) return errorState("invalid", errors);
  const body = {
    position,
    type,
    label,
    help_text: localizedText(form, "help") ?? null,
    required: checked(form, "required"),
    stat_key: choice(form, "stat_key", statKeys) ?? null,
  };
  const path = { parent_id: owner.id };
  const { error, response } = questionId
    ? await api.PATCH("/api/v1/survey-questions/{item_id}", {
        headers,
        params: { path: { item_id: questionId } },
        body,
      })
    : owner.kind === "survey"
      ? await api.POST("/api/v1/surveys/{parent_id}/survey-questions", { headers, params: { path }, body })
      : await api.POST("/api/v1/survey-templates/{parent_id}/survey-questions", {
          headers,
          params: { path },
          body,
        });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteQuestion(questionId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/survey-questions/{item_id}", {
    headers,
    params: { path: { item_id: questionId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Stable answer code for statistics, from the French label: "Bouche-à-oreille" gives "bouche_a_oreille". */
function codeFrom(label: string, taken: string[]): string {
  const base =
    label
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "option";
  if (!taken.includes(base)) return base;
  let suffix = 2;
  while (taken.includes(`${base}_${suffix}`)) suffix += 1;
  return `${base}_${suffix}`;
}

/** Add a proposed answer at the end of a choice question. */
export async function addOption(questionId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const label = localizedText(form, "label");
  if (!label?.fr) return errorState("invalid", { label_fr: "missing" });
  const existing = await api.GET("/api/v1/survey-questions/{parent_id}/survey-question-options", {
    headers,
    params: { path: { parent_id: questionId }, query: { limit: 500 } },
  });
  if (!existing.data) return toErrorState(existing.response.status, existing.error);
  const options = existing.data;
  const { error, response } = await api.POST("/api/v1/survey-questions/{parent_id}/survey-question-options", {
    headers,
    params: { path: { parent_id: questionId } },
    body: {
      position: Math.max(0, ...options.map((option) => option.position + 1)),
      code: codeFrom(
        label.fr,
        options.map((option) => option.code),
      ),
      label,
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteOption(optionId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/survey-question-options/{item_id}", {
    headers,
    params: { path: { item_id: optionId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
