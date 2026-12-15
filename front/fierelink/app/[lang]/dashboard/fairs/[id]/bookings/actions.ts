"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { receivedPayment } from "@/lib/payment-form";
import { authHeaders } from "@/lib/session";

export async function recordBookingPayment(
  bookingId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { errors, body } = receivedPayment(form);
  if (Object.keys(errors).length > 0) return errorState("invalid", errors);
  const { error, response } = await api.POST("/api/v1/bookings/{booking_id}/payments", {
    headers,
    params: { path: { booking_id: bookingId } },
    body,
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function cancelBooking(bookingId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.PATCH("/api/v1/bookings/{item_id}", {
    headers,
    params: { path: { item_id: bookingId } },
    body: { status: "cancelled" },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
