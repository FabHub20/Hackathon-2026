import proj4 from "proj4";
import { union, difference } from "polyclip-ts";
import type { Schemas } from "@/lib/api/types";
import { parseGeometry } from "@/lib/map-geometry";

export type Draft = Schemas["MetricDraft"];
export type Snapshot = Schemas["MetricSnapshot"];
export type Area = Schemas["AreaItem"];
export type Stand = Schemas["BoothItem"];
export type Point = [number, number];
export type Kind = Area["kind"];
export type Tool = Kind | "select" | "stand" | "ruler";
export type Frame = Pick<Draft, "lon" | "lat">;
export type Reference = {
  id: string;
  name: string;
  geometry: Record<string, unknown> | null;
  width?: number;
};

export function projection({ lat, lon }: Frame) {
  const transformer = proj4(
    "EPSG:4326",
    `+proj=tmerc +lat_0=${lat} +lon_0=${lon} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m +no_defs`,
  );
  return {
    local(lng: number, latitude: number): Point {
      const [x, y] = transformer.forward([lng, latitude]);
      return [Math.round(x * 1000), Math.round(y * 1000)];
    },
    gps([x, y]: Point): Point {
      return transformer.inverse([x / 1000, y / 1000]) as Point;
    },
  };
}
export type Projection = ReturnType<typeof projection>;
export const length = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const snap = (n: number) => Math.round(n / 10) * 10;
export const validPoint = (p: Point) => Math.hypot(...p) <= 2000000;
export const degrees = (a: number) => ((a % 36000) + 36000) % 36000;
export function rotate([x, y]: Point, angle: number): Point {
  const r = (angle * Math.PI) / 18000;
  return [x * Math.cos(r) + y * Math.sin(r), y * Math.cos(r) - x * Math.sin(r)];
}
export function corners(s: Stand): Point[] {
  const a = s.width / 2,
    b = s.depth / 2;
  return (
    [
      [-a, b],
      [a, b],
      [a, -b],
      [-a, -b],
    ] as Point[]
  ).map((p) => {
    const [x, y] = rotate(p, s.angle);
    return [x + s.x, y + s.y];
  });
}
export function ringArea(r: Point[]) {
  return (
    Math.abs(
      r.reduce((v, [x, y], i) => {
        const [u, w] = r[(i + 1) % r.length];
        return v + x * w - y * u;
      }, 0),
    ) / 2
  );
}
export function surface(r: Point[][]) {
  return (ringArea(r[0]) - r.slice(1).reduce((a, b) => a + ringArea(b), 0)) / 1e6;
}
export function perimeter(r: Point[]) {
  return r.reduce((n, p, i) => n + length(p, r[(i + 1) % r.length]), 0) / 1000;
}
export function stats(areas: Area[]) {
  const merge = (kind: Kind) => {
    const shapes = areas.filter((a) => a.kind === kind).map((a) => a.rings);
    return shapes.length ? union(shapes[0], ...shapes.slice(1)) : [];
  };
  const land = merge("boundary"),
    excluded = merge("excluded");
  const net = excluded.length && land.length ? difference(land, excluded) : land;
  const sum = (m: Point[][][]) => m.reduce((n, r) => n + surface(r), 0);
  return {
    gross: sum(land.map((r) => [r[0]])),
    useful: sum(net),
    outline: land.reduce((s, r) => s + perimeter(r[0]), 0),
    inner: net.flatMap((r) => r.slice(1)).reduce((s, r) => s + perimeter(r), 0),
  };
}

function cross(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
function touches(a: Point, b: Point, c: Point, d: Point) {
  for (const i of [0, 1])
    if (Math.max(a[i], b[i]) < Math.min(c[i], d[i]) || Math.min(a[i], b[i]) > Math.max(c[i], d[i]))
      return false;
  return cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0;
}
function inside(p: Point, r: Point[]) {
  let hit = false;
  for (let i = 0; i < r.length; i++) {
    const a = r[i],
      b = r[(i + 1) % r.length];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0])
      hit = !hit;
  }
  return hit;
}
export function validRings(rings: Point[][]) {
  if (!rings.length || rings.length > 32) return false;
  for (const [k, r] of rings.entries()) {
    if (r.length < 3 || r.length > 2000 || !r.every(validPoint) || !ringArea(r)) return false;
    if (k && !inside(r[0], rings[0])) return false;
    for (let j = 1; j < k; j++) if (inside(r[0], rings[j]) || inside(rings[j][0], r)) return false;
    for (let i = 0; i < r.length; i++) {
      const a = r[i],
        b = r[(i + 1) % r.length],
        prev = r[(i + r.length - 1) % r.length];
      if (
        !length(a, b) ||
        (!cross(prev, a, b) && (prev[0] - a[0]) * (b[0] - a[0]) + (prev[1] - a[1]) * (b[1] - a[1]) > 0)
      )
        return false;
      for (let h = 0; h <= k; h++) {
        const q = rings[h];
        for (let j = 0; j < (h === k ? i - 1 : q.length); j++) {
          if (h === k && i === r.length - 1 && j === 0) continue;
          if (touches(a, b, q[j], q[(j + 1) % q.length])) return false;
        }
      }
    }
  }
  return true;
}
export function legacy(ref: Reference, proj: Projection): Point[] {
  const g = parseGeometry(ref.geometry);
  if (!g) return [];
  if (g.type === "point") return [proj.local(g.lng, g.lat)];
  if (g.type === "polygon") return g.points.map(([lat, lng]) => proj.local(lng, lat));
  const [[s, w], [n, e]] = g.bounds;
  return [proj.local(w, n), proj.local(e, n), proj.local(e, s), proj.local(w, s)];
}
export function readGeoJSON(raw: string, proj: Projection, label: string): Area[] {
  const root = JSON.parse(raw);
  if (!root || root.crs) throw Error();
  const features = root.type === "FeatureCollection" ? root.features : [root];
  const out: Area[] = [];
  let total = 0;
  for (const f of features) {
    const g = f.type === "Feature" ? f.geometry : f;
    if (f.crs || g.crs || !["Polygon", "MultiPolygon"].includes(g.type)) throw Error();
    const shapes = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    for (const shape of shapes) {
      if (!Array.isArray(shape) || shape.length > 32 || out.length >= 128) throw Error();
      const rings = shape.map((ring: unknown) => {
        if (
          !Array.isArray(ring) ||
          ring.length < 4 ||
          ring.length > 2001 ||
          (total += ring.length - 1) > 10000
        )
          throw Error();
        const points = ring.map((p: unknown) => {
          if (
            !Array.isArray(p) ||
            !Number.isFinite(p[0]) ||
            !Number.isFinite(p[1]) ||
            Math.abs(p[0]) > 180 ||
            Math.abs(p[1]) > 85
          )
            throw Error();
          return proj.local(p[0], p[1]);
        });
        if (length(points[0], points.at(-1)!)) throw Error();
        return points.slice(0, -1);
      });
      if (!validRings(rings)) throw Error();
      const name = typeof f.properties?.name === "string" ? f.properties.name.trim().slice(0, 80) : "";
      out.push({
        kind: "boundary",
        rings,
        id: crypto.randomUUID(),
        name: name || label + " " + (out.length + 1),
      });
    }
  }
  if (!out.length) throw Error();
  return out;
}

export const defaults: Stand = {
  id: "new",
  kind: "stand",
  name: "A01",
  width: 2500,
  depth: 1000,
  height: 2200,
  x: 0,
  y: 0,
  angle: 0,
};

export function draftError(next: Draft) {
  if (
    next.areas.length > 128 ||
    next.stands.length > 1000 ||
    next.areas.reduce((n, a) => n + a.rings.flat().length, 0) > 10000
  ) {
    return "badFile" as const;
  }
  if (next.stands.some((s) => Math.hypot(s.x, s.y) + Math.hypot(s.width, s.depth) / 2 > 2000000)) {
    return "numeric" as const;
  }
  return null;
}
