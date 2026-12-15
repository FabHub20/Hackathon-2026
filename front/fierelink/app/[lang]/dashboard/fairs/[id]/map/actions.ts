"use server";

import { refresh } from "next/cache";

import { api } from "@/lib/api/client";
import { type ActionState, errorState, success, toErrorState } from "@/lib/api/errors";
import { zoneTypes } from "@/lib/enums";
import { checked, choice, decimal, text } from "@/lib/form-data";
import { parseGeometry } from "@/lib/map-geometry";
import { authHeaders } from "@/lib/session";

function readGeometry(form: FormData): Record<string, unknown> | null {
  const raw = text(form, "map_geometry");
  if (!raw) return null;
  try {
    const parsed = parseGeometry(JSON.parse(raw) as Record<string, unknown>);
    return parsed ? (parsed as unknown as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function optionalInt(form: FormData, name: string): number | null {
  const raw = text(form, name);
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? Number.NaN : parsed;
}

function localizedZoneName(form: FormData): Record<string, string> | undefined {
  const map: Record<string, string> = {};
  const fr = text(form, "name_fr");
  const it = text(form, "name_it");
  if (fr) map.fr = fr;
  if (it) map.it = it;
  return Object.keys(map).length > 0 ? map : undefined;
}

export async function createZone(
  siteId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const type = choice(form, "type", zoneTypes);
  const name = localizedZoneName(form);
  const capacity = optionalInt(form, "capacity");
  const parkingSpots = optionalInt(form, "parking_spots");
  const fields: Record<string, string> = {};
  if (!type) fields.type = "missing";
  if (!name) fields.name_fr = "missing";
  if (capacity !== null && Number.isNaN(capacity)) fields.capacity = "int_parsing";
  if (parkingSpots !== null && Number.isNaN(parkingSpots)) fields.parking_spots = "int_parsing";
  if (Object.keys(fields).length > 0) return errorState("invalid", fields);

  const { error, response } = await api.POST("/api/v1/sites/{parent_id}/zones", {
    headers,
    params: { path: { parent_id: siteId } },
    body: {
      type: type!,
      name: name!,
      capacity,
      parking_spots: type === "parking" ? parkingSpots : null,
      map_geometry: readGeometry(form),
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateZone(
  zoneId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const type = choice(form, "type", zoneTypes);
  const name = localizedZoneName(form);
  const capacity = optionalInt(form, "capacity");
  const parkingSpots = optionalInt(form, "parking_spots");
  const fields: Record<string, string> = {};
  if (!type) fields.type = "missing";
  if (!name) fields.name_fr = "missing";
  if (capacity !== null && Number.isNaN(capacity)) fields.capacity = "int_parsing";
  if (parkingSpots !== null && Number.isNaN(parkingSpots)) fields.parking_spots = "int_parsing";
  if (Object.keys(fields).length > 0) return errorState("invalid", fields);

  const { error, response } = await api.PATCH("/api/v1/zones/{item_id}", {
    headers,
    params: { path: { item_id: zoneId } },
    body: {
      type: type!,
      name: name!,
      capacity,
      parking_spots: type === "parking" ? parkingSpots : null,
      map_geometry: readGeometry(form),
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteZone(zoneId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/zones/{item_id}", {
    headers,
    params: { path: { item_id: zoneId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function createStand(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const zoneId = text(form, "zone_id");
  const number = text(form, "number");
  const lengthM = decimal(form, "length_m");
  const fields: Record<string, string> = {};
  if (!zoneId) fields.zone_id = "missing";
  if (!number) fields.number = "missing";
  if (!lengthM) fields.length_m = "missing";
  if (Object.keys(fields).length > 0) return errorState("invalid", fields);

  const { error, response } = await api.POST("/api/v1/zones/{parent_id}/stands", {
    headers,
    params: { path: { parent_id: zoneId! } },
    body: {
      number: number!,
      length_m: lengthM!,
      has_electricity: checked(form, "has_electricity"),
      map_geometry: readGeometry(form),
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function updateStand(
  standId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const number = text(form, "number");
  const lengthM = decimal(form, "length_m");
  const fields: Record<string, string> = {};
  if (!number) fields.number = "missing";
  if (!lengthM) fields.length_m = "missing";
  if (Object.keys(fields).length > 0) return errorState("invalid", fields);

  const { error, response } = await api.PATCH("/api/v1/stands/{item_id}", {
    headers,
    params: { path: { item_id: standId } },
    body: {
      number: number!,
      length_m: lengthM!,
      has_electricity: checked(form, "has_electricity"),
      map_geometry: readGeometry(form),
    },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}

export async function deleteStand(standId: string): Promise<ActionState> {
  const headers = await authHeaders();
  if (!headers) return errorState("not_authenticated");
  const { error, response } = await api.DELETE("/api/v1/stands/{item_id}", {
    headers,
    params: { path: { item_id: standId } },
  });
  if (!response.ok) return toErrorState(response.status, error);
  refresh();
  return success;
}
