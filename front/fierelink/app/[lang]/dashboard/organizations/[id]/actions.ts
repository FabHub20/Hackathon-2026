"use server";

import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, toErrorState } from "@/lib/api/errors";
import { sendForm } from "@/lib/api/files";
import {
  documentScopes,
  funderTypes,
  grantApplicationStatuses,
  payableTypes,
  paymentMethods,
  paymentStatuses,
  supplyCategories,
} from "@/lib/enums";
import {
  checked,
  choice,
  dayTimestamp,
  decimal,
  file,
  localizedText,
  text,
} from "@/lib/form-data";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { organizerCall, organizerUpload } from "@/lib/organizer-action";
import { authHeaders } from "@/lib/session";

// --- Suppliers -----------------------------------------------------------------------------

function supplierBody(form: FormData) {
  const name = text(form, "name");
  const category = choice(form, "category", supplyCategories);
  const fields: Record<string, string> = {};
  if (!name) fields.name = "missing";
  if (!category) fields.category = "missing";
  return {
    fields,
    body: {
      name: name ?? "",
      category: category ?? "other",
      contact_name: text(form, "contact_name") ?? null,
      phone: text(form, "phone") ?? null,
      email: text(form, "email") ?? null,
    },
  };
}

export async function createSupplier(
  organizationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = supplierBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.POST("/api/v1/organizations/{parent_id}/suppliers", {
      headers,
      params: { path: { parent_id: organizationId } },
      body,
    }),
  );
}

export async function updateSupplier(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = supplierBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/suppliers/{item_id}", { headers, params: { path: { item_id: id } }, body }),
  );
}

export async function deleteSupplier(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/suppliers/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
}

// --- Funders and calls ---------------------------------------------------------------------

function funderBody(form: FormData) {
  const name = text(form, "name");
  const type = choice(form, "type", funderTypes);
  const fields: Record<string, string> = {};
  if (!name) fields.name = "missing";
  if (!type) fields.type = "missing";
  return {
    fields,
    body: {
      name: name ?? "",
      type: type ?? "public",
      contact: text(form, "contact") ?? null,
      portal_url: text(form, "portal_url") ?? null,
    },
  };
}

export async function createFunder(
  organizationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = funderBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.POST("/api/v1/organizations/{parent_id}/funders", {
      headers,
      params: { path: { parent_id: organizationId } },
      body,
    }),
  );
}

export async function updateFunder(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = funderBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/funders/{item_id}", { headers, params: { path: { item_id: id } }, body }),
  );
}

export async function deleteFunder(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/funders/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
}

function grantCallBody(form: FormData) {
  const title = text(form, "title");
  const fields: Record<string, string> = title ? {} : { title: "missing" };
  return {
    fields,
    body: {
      title: title ?? "",
      opens_at: dayTimestamp(form, "opens_at") ?? null,
      deadline: text(form, "deadline") ?? null,
      max_amount: decimal(form, "max_amount") ?? null,
      required_document_type_ids: form
        .getAll("required_document_type_ids")
        .filter((value): value is string => typeof value === "string" && value !== ""),
      notes: text(form, "notes") ?? null,
    },
  };
}

export async function createGrantCall(
  funderId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = grantCallBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.POST("/api/v1/funders/{parent_id}/grant-calls", {
      headers,
      params: { path: { parent_id: funderId } },
      body,
    }),
  );
}

export async function updateGrantCall(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = grantCallBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/grant-calls/{item_id}", { headers, params: { path: { item_id: id } }, body }),
  );
}

export async function deleteGrantCall(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/grant-calls/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
}

// --- Grant applications --------------------------------------------------------------------

function applicationBody(form: FormData) {
  const funderId = text(form, "funder_id");
  const status = choice(form, "status", grantApplicationStatuses);
  const fields: Record<string, string> = {};
  if (!funderId) fields.funder_id = "missing";
  return {
    fields,
    body: {
      funder_id: funderId ?? "",
      fair_id: text(form, "fair_id") ?? null,
      grant_call_id: text(form, "grant_call_id") ?? null,
      status: status ?? "to_prepare",
      amount_requested: decimal(form, "amount_requested") ?? null,
      amount_granted: decimal(form, "amount_granted") ?? null,
      submitted_at: dayTimestamp(form, "submitted_at") ?? null,
      decision_at: dayTimestamp(form, "decision_at") ?? null,
      paid_at: dayTimestamp(form, "paid_at") ?? null,
      report_due_at: dayTimestamp(form, "report_due_at") ?? null,
      responsible_id: text(form, "responsible_id") ?? null,
    },
  };
}

/** Creates the application, then opens its file to attach the documents. */
export async function createGrantApplication(
  organizationId: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = applicationBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { data, error, response } = await api.POST(
    "/api/v1/organizations/{parent_id}/grant-applications",
    { headers, params: { path: { parent_id: organizationId } }, body },
  );
  if (!response.ok || !data) return toErrorState(response.status, error);
  const lang = isLocale(locale) ? locale : defaultLocale;
  redirect(`/${lang}/dashboard/organizations/${organizationId}/grants/${data.id}`);
}

export async function updateGrantApplication(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = applicationBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/grant-applications/{item_id}", {
      headers,
      params: { path: { item_id: id } },
      body,
    }),
  );
}

/** Deletes the application with its own files, then goes back to the list. */
export async function deleteGrantApplication(
  organizationId: string,
  locale: string,
  id: string,
): Promise<ActionState> {
  const result = await organizerCall((headers) =>
    api.DELETE("/api/v1/grant-applications/{item_id}", {
      headers,
      params: { path: { item_id: id } },
    }),
  );
  if (result.status !== "success") return result;
  const lang = isLocale(locale) ? locale : defaultLocale;
  redirect(`/${lang}/dashboard/organizations/${organizationId}/grants`);
}

/** Attach a document already uploaded once for the organization. */
export async function attachOrganizationDocument(
  applicationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const documentId = text(form, "organization_document_id");
  if (!documentId) return errorState("invalid", { organization_document_id: "missing" });
  const [documentTypeId, organizationDocumentId] = documentId.split(":");
  return organizerCall((headers) =>
    api.POST("/api/v1/grant-applications/{parent_id}/grant-application-documents", {
      headers,
      params: { path: { parent_id: applicationId } },
      body: { organization_document_id: organizationDocumentId, document_type_id: documentTypeId },
    }),
  );
}

export async function uploadApplicationDocument(
  applicationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const upload = file(form, "file");
  const documentTypeId = text(form, "document_type_id");
  const fields: Record<string, string> = {};
  if (!documentTypeId) fields.document_type_id = "missing";
  if (!upload) fields.file = "missing";
  if (!upload || !documentTypeId) return errorState("invalid", fields);
  const body = new FormData();
  body.set("document_type_id", documentTypeId);
  body.set("file", upload);
  return organizerUpload((headers) =>
    sendForm(
      "POST",
      `/api/v1/grant-applications/${encodeURIComponent(applicationId)}/grant-application-documents/upload`,
      body,
      headers,
    ),
  );
}

export async function detachApplicationDocument(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/grant-application-documents/{item_id}", {
      headers,
      params: { path: { item_id: id } },
    }),
  );
}

// --- Document types and administrative documents -------------------------------------------

function documentTypeBody(form: FormData) {
  const code = text(form, "code");
  const label = localizedText(form, "label");
  const appliesTo = choice(form, "applies_to", documentScopes);
  const fields: Record<string, string> = {};
  if (!code) fields.code = "missing";
  if (!label) fields.label_fr = "missing";
  if (!appliesTo) fields.applies_to = "missing";
  return {
    fields,
    body: {
      code: code ?? "",
      label: label ?? {},
      applies_to: appliesTo ?? "organization",
      required: checked(form, "required"),
      has_expiry: checked(form, "has_expiry"),
    },
  };
}

export async function createDocumentType(
  organizationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = documentTypeBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.POST("/api/v1/organizations/{parent_id}/document-types", {
      headers,
      params: { path: { parent_id: organizationId } },
      body,
    }),
  );
}

export async function updateDocumentType(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = documentTypeBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/document-types/{item_id}", {
      headers,
      params: { path: { item_id: id } },
      body,
    }),
  );
}

export async function deleteDocumentType(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/document-types/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
}

export async function uploadOrganizationDocument(
  organizationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const upload = file(form, "file");
  const documentTypeId = text(form, "document_type_id");
  const fields: Record<string, string> = {};
  if (!documentTypeId) fields.document_type_id = "missing";
  if (!upload) fields.file = "missing";
  if (!upload || !documentTypeId) return errorState("invalid", fields);
  const body = new FormData();
  body.set("document_type_id", documentTypeId);
  body.set("file", upload);
  const expiresAt = dayTimestamp(form, "expires_at");
  if (expiresAt) body.set("expires_at", expiresAt);
  return organizerUpload((headers) =>
    sendForm(
      "POST",
      `/api/v1/organizations/${encodeURIComponent(organizationId)}/organization-documents`,
      body,
      headers,
    ),
  );
}

export async function deleteOrganizationDocument(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/organization-documents/{item_id}", {
      headers,
      params: { path: { item_id: id } },
    }),
  );
}

// --- Payments received ---------------------------------------------------------------------

/** Record a payment received outside Klarna: a cheque, a transfer or cash. */
export async function recordPayment(
  organizationId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const payable = text(form, "payable");
  const [payableType, payableId] = payable?.split(":") ?? [];
  const type = payableTypes.find((value) => value === payableType);
  const amount = decimal(form, "amount");
  const method = choice(form, "method", paymentMethods);
  const fields: Record<string, string> = {};
  if (!type || !payableId) fields.payable = "missing";
  if (!amount) fields.amount = "missing";
  if (!method) fields.method = "missing";
  if (!type || !payableId || !amount || !method) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.POST("/api/v1/organizations/{parent_id}/payments", {
      headers,
      params: { path: { parent_id: organizationId } },
      body: {
        payable_type: type,
        payable_id: payableId,
        amount,
        method,
        status: choice(form, "status", paymentStatuses) ?? "paid",
        reference: text(form, "reference") ?? null,
        received_at: dayTimestamp(form, "received_at") ?? null,
        cashed_at: dayTimestamp(form, "cashed_at") ?? null,
      },
    }),
  );
}

export async function updatePayment(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const status = choice(form, "status", paymentStatuses);
  if (!status) return errorState("invalid", { status: "missing" });
  return organizerCall((headers) =>
    api.PATCH("/api/v1/payments/{item_id}", {
      headers,
      params: { path: { item_id: id } },
      body: {
        status,
        reference: text(form, "reference") ?? null,
        received_at: dayTimestamp(form, "received_at") ?? null,
        cashed_at: dayTimestamp(form, "cashed_at") ?? null,
      },
    }),
  );
}

export async function deletePayment(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/payments/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
}
