import type { Schemas } from "@/lib/api/types";

export type LatLngTuple = [number, number];
export type BoundsTuple = [LatLngTuple, LatLngTuple];

export type MapGeometry =
  | { type: "point"; lat: number; lng: number }
  | { type: "rect"; bounds: BoundsTuple }
  | { type: "polygon"; points: LatLngTuple[] };

/** Default center: Vezzani (Haute-Corse), reference fair site. */
export const DEFAULT_CORSICA_CENTER: LatLngTuple = [42.1736, 9.2464];

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isLatLngTuple(value: unknown): value is LatLngTuple {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    isFiniteNumber(value[0]) &&
    isFiniteNumber(value[1])
  );
}

/** Parse a backend JSONB map_geometry safely into a typed point, rectangle or polygon. */
export function parseGeometry(raw: Record<string, unknown> | null | undefined): MapGeometry | null {
  if (!raw || typeof raw !== "object") return null;
  if (raw.type === "point" && isFiniteNumber(raw.lat) && isFiniteNumber(raw.lng)) {
    return { type: "point", lat: raw.lat, lng: raw.lng };
  }
  if (raw.type === "rect" && Array.isArray(raw.bounds) && raw.bounds.length === 2) {
    const [a, b] = raw.bounds;
    if (isLatLngTuple(a) && isLatLngTuple(b)) {
      return {
        type: "rect",
        bounds: [
          [Math.min(a[0], b[0]), Math.min(a[1], b[1])],
          [Math.max(a[0], b[0]), Math.max(a[1], b[1])],
        ],
      };
    }
  }
  if (raw.type === "polygon" && Array.isArray(raw.points) && raw.points.length >= 3) {
    const valid = raw.points.filter(isLatLngTuple);
    if (valid.length >= 3) {
      return { type: "polygon", points: valid };
    }
  }
  return null;
}

export function geometryCenter(geometry: MapGeometry): LatLngTuple {
  if (geometry.type === "point") return [geometry.lat, geometry.lng];
  if (geometry.type === "rect") {
    const [[s, w], [n, e]] = geometry.bounds;
    return [(s + n) / 2, (w + e) / 2];
  }
  const lat = geometry.points.reduce((sum, p) => sum + p[0], 0) / geometry.points.length;
  const lng = geometry.points.reduce((sum, p) => sum + p[1], 0) / geometry.points.length;
  return [lat, lng];
}

export function geometryPoints(geometry: MapGeometry): LatLngTuple[] {
  if (geometry.type === "point") return [[geometry.lat, geometry.lng]];
  if (geometry.type === "rect") return [geometry.bounds[0], geometry.bounds[1]];
  return geometry.points;
}

export function formatCoord(value: number): string {
  return value.toFixed(6);
}

export function parseCoordString(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

/** High-contrast stroke/fill colors per zone type, compatible with WCAG contrast and palette. */
export const zoneColors: Record<Schemas["ZoneType"], { stroke: string; fill: string; short: string }> = {
  stands: { stroke: "#5A3378", fill: "#5A3378", short: "S" },
  kitchen: { stroke: "#9A3412", fill: "#EA580C", short: "C" },
  bar: { stroke: "#92400E", fill: "#D97706", short: "B" },
  stage: { stroke: "#6B21A8", fill: "#9333EA", short: "SC" },
  kids: { stroke: "#0F766E", fill: "#14B8A6", short: "E" },
  parking: { stroke: "#1D4ED8", fill: "#3B82F6", short: "P" },
  first_aid: { stroke: "#A4161A", fill: "#DC2626", short: "+" },
  toilets: { stroke: "#334155", fill: "#64748B", short: "WC" },
  reception: { stroke: "#1B5E20", fill: "#16A34A", short: "i" },
  security: { stroke: "#111827", fill: "#374151", short: "SEC" },
};
