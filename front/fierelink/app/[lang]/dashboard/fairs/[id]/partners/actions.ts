"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { sendForm } from "@/lib/api/files";
import { bookletFormats, sponsorshipStatuses, visualStatuses } from "@/lib/enums";
import { checked, choice, decimal, file, localizedText, text } from "@/lib/form-data";
import { toApiLocale } from "@/lib/i18n/config";
import { receivedPayment } from "@/lib/payment-form";
import { authHeaders } from "@/lib/session";

/** Create an offer when `offerId` is null, update it otherwise. */
export async function savePartnershipOffer(
  fairId: string,
  offerId: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const code = text(form, "code");
  const name = localizedText(form, "name");
  const price = decimal(form, "price");
  const errors: Record<string, string> = {};
  if (!code) errors.code = "missing";
  if (!name?.fr) errors.name_fr = "missing";
  if (!price) errors.price = "missing";
  if (!code || !name?.fr || !price) return errorState("invalid", errors);
  const body = {
    code,
    name,
    price,
    benefits: localizedText(form, "benefits") ?? null,
    booklet_format: choice(form, "booklet_format", bookletFormats) ?? null,
    booklet_page_fraction: decimal(form, "booklet_page_fraction") ?? null,
    shown_on_website: checked(form, "shown_on_website"),
    shown_on_map: checked(form, "shown_on_map"),
    sort_order: Number.parseInt(text(form, "sort_order") ?? "0", 10) || 0,
  };
  const { error, response } = offerId
    ? await api.PATCH("/api/v1/partnership-offers/{item_id}", {
        headers,
        params: { path: { item_id: offerId } },
        body,
      })
    : await api.POST("/api/v1/fairs/{parent_id}/partnership-offers", {
        headers,
        params: { path: { parent_id: fairId } },
        body,
      });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deletePartnershipOffer(offerId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/partnership-offers/{item_id}", {
    headers,
    params: { path: { item_id: offerId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function sendQuote(
  sponsorshipId: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const amount = decimal(form, "quote_amount");
  if (!amount) return errorState("invalid", { quote_amount: "missing" });
  const { data, error, response } = await api.POST("/api/v1/sponsorships/{sponsorship_id}/send-quote", {
    headers,
    params: { path: { sponsorship_id: sponsorshipId } },
    body: { quote_amount: amount, locale: toApiLocale(locale) },
  });
  if (!response.ok || !data) return toErrorState(response.status, error);
  refresh();
  return { status: "success", message: data.email_sent ? "sent" : "no_email" };
}

export async function recordSponsorshipPayment(
  sponsorshipId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = receivedPayment(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.POST("/api/v1/sponsorships/{sponsorship_id}/payments", {
    headers,
    params: { path: { sponsorship_id: sponsorshipId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

/** Validating the logo and visual shows the partner; the API keeps the status in step. */
export async function setSponsorshipDisplayed(
  sponsorshipId: string,
  displayed: boolean,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/sponsorships/{item_id}", {
    headers,
    params: { path: { item_id: sponsorshipId } },
    body: { is_displayed: displayed },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateSponsorshipFollowUp(
  sponsorshipId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const status = choice(form, "status", sponsorshipStatuses);
  const visualStatus = choice(form, "visual_status", visualStatuses);
  if (!status || !visualStatus) {
    return errorState("invalid", {
      ...(status ? {} : { status: "missing" }),
      ...(visualStatus ? {} : { visual_status: "missing" }),
    });
  }
  const { error, response } = await api.PATCH("/api/v1/sponsorships/{item_id}", {
    headers,
    params: { path: { item_id: sponsorshipId } },
    body: {
      status,
      visual_status: visualStatus,
      zone_id: text(form, "zone_id") ?? null,
      invoice_number: text(form, "invoice_number") ?? null,
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

async function uploadArtwork(
  sponsorshipId: string,
  kind: "logo" | "visual",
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
    `/api/v1/sponsorships/${encodeURIComponent(sponsorshipId)}/${kind}`,
    payload,
    headers,
  );
  if (!result.ok) return toErrorState(result.status, result.json);
  refresh();
  return success;
}

export async function uploadSponsorshipLogo(
  sponsorshipId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return uploadArtwork(sponsorshipId, "logo", form);
}

export async function uploadSponsorshipVisual(
  sponsorshipId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return uploadArtwork(sponsorshipId, "visual", form);
}
