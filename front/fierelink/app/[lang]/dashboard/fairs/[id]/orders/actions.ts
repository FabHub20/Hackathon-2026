"use server";

import { redirect } from "next/navigation";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, toErrorState } from "@/lib/api/errors";
import { sendForm } from "@/lib/api/files";
import { orderDocumentTypes, orderStatuses, supplyCategories } from "@/lib/enums";
import { choice, dayTimestamp, decimal, file, text } from "@/lib/form-data";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { organizerCall, organizerUpload } from "@/lib/organizer-action";
import { authHeaders } from "@/lib/session";

function orderBody(form: FormData) {
  const title = text(form, "title");
  const category = choice(form, "category", supplyCategories);
  const fields: Record<string, string> = {};
  if (!title) fields.title = "missing";
  if (!category) fields.category = "missing";
  return {
    fields,
    body: {
      title: title ?? "",
      category: category ?? "other",
      status: choice(form, "status", orderStatuses) ?? "to_order",
      supplier_id: text(form, "supplier_id") ?? null,
      zone_id: text(form, "zone_id") ?? null,
      responsible_id: text(form, "responsible_id") ?? null,
      ordered_at: dayTimestamp(form, "ordered_at") ?? null,
      delivery_at: dayTimestamp(form, "delivery_at") ?? null,
      return_at: dayTimestamp(form, "return_at") ?? null,
      total_amount: decimal(form, "total_amount") ?? null,
    },
  };
}

/** Creates the order, then opens it to add its lines and documents. */
export async function createOrder(
  fairId: string,
  locale: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { fields, body } = orderBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { data, error, response } = await api.POST("/api/v1/fairs/{parent_id}/orders", {
    headers,
    params: { path: { parent_id: fairId } },
    body,
  });
  if (!response.ok || !data) return toErrorState(response.status, error);
  const lang = isLocale(locale) ? locale : defaultLocale;
  redirect(`/${lang}/dashboard/fairs/${fairId}/orders/${data.id}`);
}

export async function updateOrder(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = orderBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/orders/{item_id}", { headers, params: { path: { item_id: id } }, body }),
  );
}

export async function deleteOrder(fairId: string, locale: string, id: string): Promise<ActionState> {
  const result = await organizerCall((headers) =>
    api.DELETE("/api/v1/orders/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
  if (result.status !== "success") return result;
  const lang = isLocale(locale) ? locale : defaultLocale;
  redirect(`/${lang}/dashboard/fairs/${fairId}/orders`);
}

function lineBody(form: FormData) {
  const label = text(form, "label");
  const quantity = decimal(form, "quantity");
  const unitPrice = decimal(form, "unit_price");
  const fields: Record<string, string> = {};
  if (!label) fields.label = "missing";
  if (!quantity) fields.quantity = "missing";
  if (!unitPrice) fields.unit_price = "missing";
  return {
    fields,
    body: {
      label: label ?? "",
      quantity: quantity ?? "0",
      unit_price: unitPrice ?? "0",
      unit: text(form, "unit") ?? null,
    },
  };
}

export async function createOrderLine(orderId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = lineBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.POST("/api/v1/orders/{parent_id}/order-lines", {
      headers,
      params: { path: { parent_id: orderId } },
      body,
    }),
  );
}

export async function updateOrderLine(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { fields, body } = lineBody(form);
  if (Object.keys(fields).length) return errorState("invalid", fields);
  return organizerCall((headers) =>
    api.PATCH("/api/v1/order-lines/{item_id}", { headers, params: { path: { item_id: id } }, body }),
  );
}

export async function deleteOrderLine(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/order-lines/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
}

export async function uploadOrderDocument(
  orderId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const upload = file(form, "file");
  const type = choice(form, "document_type_id", orderDocumentTypes);
  const fields: Record<string, string> = {};
  if (!type) fields.document_type_id = "missing";
  if (!upload) fields.file = "missing";
  if (!upload || !type) return errorState("invalid", fields);
  const body = new FormData();
  body.set("type", type);
  body.set("file", upload);
  return organizerUpload((headers) =>
    sendForm("POST", `/api/v1/orders/${encodeURIComponent(orderId)}/order-documents`, body, headers),
  );
}

export async function deleteOrderDocument(id: string): Promise<ActionState> {
  return organizerCall((headers) =>
    api.DELETE("/api/v1/order-documents/{item_id}", { headers, params: { path: { item_id: id } } }),
  );
}
