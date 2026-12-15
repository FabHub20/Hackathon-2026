"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { taskStatuses } from "@/lib/enums";
import { availabilitySlots, fairDateTime } from "@/lib/fair-time";
import { choice } from "@/lib/form-data";
import { authHeaders } from "@/lib/session";

/**
 * Skills of a member for one organization, sent as "level_<skill id>" = 0 (no) to 3.
 * Used by volunteers on their profile and by organizers for someone without the app.
 */
export async function saveMemberSkills(
  organizationId: string,
  userId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const skills: { skill_id: string; level: number }[] = [];
  for (const [name, value] of form.entries()) {
    if (!name.startsWith("level_") || typeof value !== "string") continue;
    const level = Number.parseInt(value, 10);
    if (level >= 1 && level <= 3) skills.push({ skill_id: name.slice("level_".length), level });
  }
  const { error, response } = await api.PUT(
    "/api/v1/organizations/{organization_id}/members/{user_id}/skills",
    {
      headers,
      params: { path: { organization_id: organizationId, user_id: userId } },
      body: { skills },
    },
  );
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/**
 * Availability of a member for one fair. Ticked boxes are "slot" = "<day>|<slot key>";
 * slots typed elsewhere that match no box come back as "keep" = "<start>|<end>".
 */
export async function saveAvailabilities(
  fairId: string,
  userId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const slots: { starts_at: string; ends_at: string }[] = [];
  for (const value of form.getAll("slot")) {
    if (typeof value !== "string") continue;
    const [day, key] = value.split("|");
    const slot = availabilitySlots.find((item) => item.key === key);
    if (!day || !slot || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    slots.push({ starts_at: fairDateTime(day, slot.start), ends_at: fairDateTime(day, slot.end) });
  }
  for (const value of form.getAll("keep")) {
    if (typeof value !== "string") continue;
    const [starts_at, ends_at] = value.split("|");
    if (starts_at && ends_at) slots.push({ starts_at, ends_at });
  }
  const { error, response } = await api.PUT(
    "/api/v1/fairs/{fair_id}/members/{user_id}/availabilities",
    {
      headers,
      params: { path: { fair_id: fairId, user_id: userId } },
      body: { slots },
    },
  );
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** A volunteer confirms or declines a shift they were put on. */
export async function respondToShift(
  assignmentId: string,
  status: "accepted" | "declined",
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/me/shift-assignments/{assignment_id}", {
    headers,
    params: { path: { assignment_id: assignmentId } },
    body: { status },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateMyTask(taskId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const status = choice(form, "status", taskStatuses);
  if (!status) return errorState("invalid", { status: "missing" });
  const { error, response } = await api.PATCH("/api/v1/me/tasks/{task_id}", {
    headers,
    params: { path: { task_id: taskId } },
    body: { status },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** A volunteer takes a shift that still needs people: accepted at once. */
export async function takeOpenShift(shiftId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.POST("/api/v1/me/open-shifts/{shift_id}", {
    headers,
    params: { path: { shift_id: shiftId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
