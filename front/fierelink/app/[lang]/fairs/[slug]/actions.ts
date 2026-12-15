"use server";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { sponsorshipTypes } from "@/lib/enums";
import { checked, choice, text } from "@/lib/form-data";
import { toApiLocale } from "@/lib/i18n/config";
import { registrationFields } from "@/lib/registration-fields";

// Consent is checked here so the API only ever receives an explicit agreement.
const NO_CONSENT = errorState("invalid", { consent: "literal_error" });

export async function registerExhibitor(
  slug: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!checked(form, "consent")) return NO_CONSENT;
  const { error, response } = await api.POST("/api/v1/public/fairs/{slug}/registrations", {
    params: { path: { slug } },
    body: {
      ...registrationFields(form),
      company_name: text(form, "company_name") ?? "",
      email: text(form, "email") ?? "",
      quality_labels: (text(form, "quality_labels") ?? "")
        .split(",")
        .map((label) => label.trim())
        .filter(Boolean),
      locale: toApiLocale(locale),
      consent: true,
      fax_number: text(form, "fax_number") ?? "",
    },
  });
  return response.ok ? success : toErrorState(response.status, error);
}

export async function requestPartnership(
  slug: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!checked(form, "consent")) return NO_CONSENT;
  const { error, response } = await api.POST("/api/v1/public/fairs/{slug}/sponsorships", {
    params: { path: { slug } },
    body: {
      company_name: text(form, "company_name") ?? "",
      contact_name: text(form, "contact_name") ?? "",
      email: text(form, "email") ?? "",
      phone: text(form, "phone"),
      address: text(form, "address"),
      is_institution: checked(form, "is_institution"),
      offer_code: text(form, "offer_code"),
      type: choice(form, "type", sponsorshipTypes),
      message: text(form, "message"),
      locale: toApiLocale(locale),
      consent: true,
      fax_number: text(form, "fax_number") ?? "",
    },
  });
  return response.ok ? success : toErrorState(response.status, error);
}

export async function bookEntry(
  slug: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!checked(form, "consent")) return NO_CONSENT;
  const { error, response } = await api.POST("/api/v1/public/fairs/{slug}/bookings", {
    params: { path: { slug } },
    body: {
      full_name: text(form, "full_name") ?? "",
      email: text(form, "email") ?? "",
      quantity: Number(text(form, "quantity")),
      locale: toApiLocale(locale),
      consent: true,
      fax_number: text(form, "fax_number") ?? "",
    },
  });
  return response.ok ? success : toErrorState(response.status, error);
}
