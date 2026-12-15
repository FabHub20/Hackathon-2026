"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { fromLocalInput } from "@/lib/datetime";
import { programCategories } from "@/lib/enums";
import { checked, choice, localizedText, text } from "@/lib/form-data";
import { authHeaders } from "@/lib/session";

function parseEvent(form: FormData) {
  const title = localizedText(form, "title");
  const startsAt = fromLocalInput(text(form, "starts_at") ?? "");
  const endsAt = fromLocalInput(text(form, "ends_at") ?? "");
  const errors: Record<string, string> = {};
  if (!title?.fr) errors.title_fr = "missing";
  if (!startsAt) errors.starts_at = "missing";
  if (!endsAt) errors.ends_at = "missing";
  if (startsAt && endsAt && endsAt <= startsAt) errors.ends_at = "ends_before_start";
  return {
    errors,
    body: {
      title: title ?? {},
      description: localizedText(form, "description") ?? null,
      category: choice(form, "category", programCategories) ?? "other",
      zone_id: text(form, "zone_id") ?? null,
      starts_at: startsAt ?? "",
      ends_at: endsAt ?? "",
      is_public: checked(form, "is_public"),
    },
  };
}

/** Create an event when `eventId` is null, update it otherwise. */
export async function saveProgramEvent(
  fairId: string,
  eventId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = parseEvent(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = eventId
    ? await api.PATCH("/api/v1/program-events/{item_id}", {
        headers,
        params: { path: { item_id: eventId } },
        body,
      })
    : await api.POST("/api/v1/fairs/{parent_id}/program-events", {
        headers,
        params: { path: { parent_id: fairId } },
        body,
      });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteProgramEvent(eventId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/program-events/{item_id}", {
    headers,
    params: { path: { item_id: eventId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Show the programme on the public page from now on, or take it back. */
export async function setProgramPublished(fairId: string, published: boolean): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/fairs/{item_id}", {
    headers,
    params: { path: { item_id: fairId } },
    body: { program_published_at: published ? new Date().toISOString() : null },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
