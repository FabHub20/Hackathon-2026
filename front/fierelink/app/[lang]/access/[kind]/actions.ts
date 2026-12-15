"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import {
  type AccessKind,
  accessKinds,
  accessToken,
  forgetAccessToken,
  isAccessKind,
  rememberAccessToken,
} from "@/lib/access-links";
import { api } from "@/lib/api/client";
import { sendForm } from "@/lib/api/files";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { choice, file, text } from "@/lib/form-data";
import { toApiLocale } from "@/lib/i18n/config";
import { registrationFields } from "@/lib/registration-fields";

// Same bounds and alphabet as the tokens the API issues (URL-safe base64).
const TOKEN = /^[\w-]{20,200}$/;

const EXPIRED = errorState("link_invalid_or_expired");

/** Keep the token of a personal link in a session cookie, out of the URL and of scripts. */
export async function rememberAccessLink(kind: string, token: string): Promise<void> {
  if (isAccessKind(kind) && TOKEN.test(token)) await rememberAccessToken(kind, token);
}

export async function forgetAccessLink(kind: string): Promise<void> {
  if (isAccessKind(kind)) await forgetAccessToken(kind);
  refresh();
}

async function tokenHeader(kind: AccessKind) {
  const token = await accessToken(kind);
  return token ? { "X-Access-Token": token } : undefined;
}

export async function updateRegistration(_: ActionState, form: FormData): Promise<ActionState> {
  const header = await tokenHeader("registration");
  if (!header) return EXPIRED;
  const { error, response } = await api.PATCH("/api/v1/public/registrations/me", {
    params: { header },
    body: registrationFields(form),
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function submitRegistration(): Promise<ActionState> {
  const header = await tokenHeader("registration");
  if (!header) return EXPIRED;
  const { error, response } = await api.POST("/api/v1/public/registrations/me/submit", {
    params: { header },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function uploadRegistrationDocument(_: ActionState, form: FormData): Promise<ActionState> {
  const header = await tokenHeader("registration");
  if (!header) return EXPIRED;
  const upload = file(form, "file");
  const documentType = text(form, "document_type_id");
  if (!upload || !documentType) {
    const fields: Record<string, string> = {};
    if (!documentType) fields.document_type_id = "missing";
    if (!upload) fields.file = "missing";
    return errorState("invalid", fields);
  }
  const body = new FormData();
  body.set("document_type_id", documentType);
  body.set("file", upload);
  const expiresAt = text(form, "expires_at");
  // Midday UTC keeps the picked calendar day in every European time zone.
  if (expiresAt) body.set("expires_at", `${expiresAt}T12:00:00Z`);
  const sent = await sendForm("POST", "/api/v1/public/registrations/me/documents", body, header);
  if (!sent.ok) return toErrorState(sent.status, sent.json);
  refresh();
  return success;
}

export async function acceptQuote(): Promise<ActionState> {
  const header = await tokenHeader("sponsorship");
  if (!header) return EXPIRED;
  const { error, response } = await api.POST("/api/v1/public/sponsorships/me/accept", {
    params: { header },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function uploadArtwork(
  artwork: "logo" | "visual",
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const header = await tokenHeader("sponsorship");
  if (!header) return EXPIRED;
  const upload = file(form, "file");
  if (!upload) return errorState("invalid", { file: "missing" });
  const body = new FormData();
  body.set("file", upload);
  const sent = await sendForm("PUT", `/api/v1/public/sponsorships/me/${artwork}`, body, header);
  if (!sent.ok) return toErrorState(sent.status, sent.json);
  refresh();
  return success;
}

export async function resendLink(locale: string, _: ActionState, form: FormData): Promise<ActionState> {
  const kind = choice(form, "kind", accessKinds);
  if (!kind) return errorState("invalid", { kind: "missing" });
  const { error, response } = await api.POST("/api/v1/public/access-links/resend", {
    body: {
      kind,
      fair_slug: text(form, "fair_slug") ?? "",
      email: text(form, "email") ?? "",
      locale: toApiLocale(locale),
      fax_number: text(form, "fax_number") ?? "",
    },
  });
  return response.ok ? success : toErrorState(response.status, error);
}

/** Open Klarna's hosted payment page: the bank details are typed there, never on our site. */
export async function startPayment(kind: string, locale: string): Promise<ActionState> {
  if (!isAccessKind(kind)) return errorState("invalid");
  const header = await tokenHeader(kind);
  if (!header) return EXPIRED;
  const options = {
    params: { header },
    body: { locale: toApiLocale(locale) },
  };
  const { data, error, response } =
    kind === "registration"
      ? await api.POST("/api/v1/public/registrations/me/payment", options)
      : kind === "sponsorship"
        ? await api.POST("/api/v1/public/sponsorships/me/payment", options)
        : await api.POST("/api/v1/public/bookings/me/payment", options);
  if (!response.ok || !data) return toErrorState(response.status, error);
  // Only ever leave the site for the provider's secure page.
  if (!data.redirect_url.startsWith("https://")) return errorState("payment_provider_error");
  redirect(data.redirect_url);
}

/** Back from the payment page: ask the API to check the outcome with Klarna right away. */
export async function refreshPayment(kind: string): Promise<ActionState> {
  if (!isAccessKind(kind)) return errorState("invalid");
  const header = await tokenHeader(kind);
  if (!header) return EXPIRED;
  const options = { params: { header } };
  const { data, error, response } =
    kind === "registration"
      ? await api.POST("/api/v1/public/registrations/me/payment/refresh", options)
      : kind === "sponsorship"
        ? await api.POST("/api/v1/public/sponsorships/me/payment/refresh", options)
        : await api.POST("/api/v1/public/bookings/me/payment/refresh", options);
  if (!response.ok || !data) return toErrorState(response.status, error);
  refresh();
  return { status: "success", message: data.paid ? "paid" : "pending" };
}
