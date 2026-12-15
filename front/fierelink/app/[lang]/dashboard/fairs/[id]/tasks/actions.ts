"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { taskStatuses } from "@/lib/enums";
import { choice, text } from "@/lib/form-data";
import { authHeaders } from "@/lib/session";

function parseTask(form: FormData) {
  const title = text(form, "title");
  const errors: Record<string, string> = {};
  if (!title) errors.title = "missing";
  return {
    errors,
    body: {
      title: title ?? "",
      description: text(form, "description") ?? null,
      assignee_id: text(form, "assignee_id") ?? null,
      due_date: text(form, "due_date") ?? null,
      status: choice(form, "status", taskStatuses) ?? "todo",
    },
  };
}

export async function createTask(fairId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseTask(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.POST("/api/v1/fairs/{parent_id}/tasks", {
    headers,
    params: { path: { parent_id: fairId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateTask(taskId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseTask(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.PATCH("/api/v1/tasks/{item_id}", {
    headers,
    params: { path: { item_id: taskId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteTask(taskId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/tasks/{item_id}", {
    headers,
    params: { path: { item_id: taskId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
