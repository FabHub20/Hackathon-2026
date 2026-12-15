"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { announcementAudiences, localOfferTypes } from "@/lib/enums";
import { checked, choice, localizedText, text } from "@/lib/form-data";
import { authHeaders } from "@/lib/session";

/** Create an announcement when `announcementId` is null, update it otherwise. */
export async function saveAnnouncement(
  fairId: string,
  announcementId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const title = localizedText(form, "title");
  const body = localizedText(form, "body");
  const errors: Record<string, string> = {};
  if (!title?.fr) errors.title_fr = "missing";
  if (!body?.fr) errors.body_fr = "missing";
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const payload = {
    title: title ?? {},
    body: body ?? {},
    audience: choice(form, "audience", announcementAudiences) ?? "public",
  };
  const { error, response } = announcementId
    ? await api.PATCH("/api/v1/announcements/{item_id}", {
        headers,
        params: { path: { item_id: announcementId } },
        body: payload,
      })
    : await api.POST("/api/v1/fairs/{parent_id}/announcements", {
        headers,
        params: { path: { parent_id: fairId } },
        body: payload,
      });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function setAnnouncementPublished(
  announcementId: string,
  published: boolean,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/announcements/{item_id}", {
    headers,
    params: { path: { item_id: announcementId } },
    body: { published_at: published ? new Date().toISOString() : null },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteAnnouncement(announcementId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/announcements/{item_id}", {
    headers,
    params: { path: { item_id: announcementId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** One-click urgent call to volunteers: creates and publishes immediately with audience=organizers. */
export async function sendUrgentVolunteerCall(
  fairId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const title = text(form, "title");
  const body = text(form, "body");
  const errors: Record<string, string> = {};
  if (!title) errors.title = "missing";
  if (!body) errors.body = "missing";
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.POST("/api/v1/fairs/{parent_id}/announcements", {
    headers,
    params: { path: { parent_id: fairId } },
    body: {
      title: { fr: title! },
      body: { fr: body! },
      audience: "organizers",
      published_at: new Date().toISOString(),
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Create a local offer when `offerId` is null, update it otherwise. */
export async function saveLocalOffer(
  organizationId: string,
  fairId: string,
  offerId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const name = text(form, "name");
  const type = choice(form, "type", localOfferTypes);
  const errors: Record<string, string> = {};
  if (!name) errors.name = "missing";
  if (!type) errors.type = "missing";
  if (!name || !type) return errorState("invalid", errors);
  const payload = {
    type,
    name,
    // Null: shown on every fair of the association.
    fair_id: checked(form, "all_fairs") ? null : fairId,
    description: localizedText(form, "description") ?? null,
    address: text(form, "address") ?? null,
    phone: text(form, "phone") ?? null,
    url: text(form, "url") ?? null,
  };
  const { error, response } = offerId
    ? await api.PATCH("/api/v1/local-offers/{item_id}", {
        headers,
        params: { path: { item_id: offerId } },
        body: payload,
      })
    : await api.POST("/api/v1/organizations/{parent_id}/local-offers", {
        headers,
        params: { path: { parent_id: organizationId } },
        body: payload,
      });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteLocalOffer(offerId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/local-offers/{item_id}", {
    headers,
    params: { path: { item_id: offerId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
