"use server";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, toErrorState } from "@/lib/api/errors";
import { assistantTasks, locales } from "@/lib/enums";
import { choice, text } from "@/lib/form-data";
import { authHeaders } from "@/lib/session";

/** Asks the assistant for a draft; the text comes back in the success message, nothing is saved. */
export async function draftWithAssistant(fairId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const task = choice(form, "task", assistantTasks);
  const locale = choice(form, "locale", locales);
  const instructions = text(form, "instructions") ?? "";
  const fields: Record<string, string> = {};
  if (!task) fields.task = "missing";
  if (!locale) fields.locale = "missing";
  if (instructions.length > 2000) fields.instructions = "string_too_long";
  if (task === "free" && !instructions) fields.instructions = "missing";
  if (!task || !locale || Object.keys(fields).length) return errorState("invalid", fields);
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { data, error, response } = await api.POST("/api/v1/fairs/{fair_id}/assistant", {
    headers,
    params: { path: { fair_id: fairId } },
    body: { task, locale, instructions },
  });
  if (!response.ok || !data) return toErrorState(response.status, error);
  return { status: "success", message: data.text };
}
