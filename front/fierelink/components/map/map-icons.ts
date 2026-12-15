import type { Schemas } from "@/lib/api/types";
import type { LatLngTuple } from "@/lib/map-geometry";

export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Crisp white festival-plan SVG glyph for each zone type (20x20 viewBox). */
const zoneGlyphs: Record<Schemas["ZoneType"], string> = {
  // Awning / market stand
  stands: `<path d="M3 8l2-4h10l2 4v2a2 2 0 01-2 2h-1v5H6v-5H5a2 2 0 01-2-2V8zm5 4v3h4v-3H8z" fill="currentColor"/>`,
  // Fork & knife
  kitchen: `<path d="M6 3v5a2 2 0 002 2v7h1.5v-7a2 2 0 002-2V3H10v4H9V3H7.5v4H6.5V3H6zm8 0c-1.1 0-2 1.3-2 3.5V11h1.5v6H15V3h-1z" fill="currentColor"/>`,
  // Glass / bar
  bar: `<path d="M4 4h12l-5 6v5h3v1.5H6V15h3v-5L4 4z" fill="currentColor"/>`,
  // Music note / stage
  stage: `<path d="M15 3v9.5a2.5 2.5 0 11-1.5-2.3V6.5l-6 1.5v6.5A2.5 2.5 0 116 12.2V5.5L15 3z" fill="currentColor"/>`,
  // Star / kids
  kids: `<path d="M10 2.5l2.3 4.7 5.2.8-3.8 3.6.9 5.2L10 14.3 5.4 16.8l.9-5.2L2.5 8l5.2-.8L10 2.5z" fill="currentColor"/>`,
  // Bold P
  parking: `<text x="10" y="15" text-anchor="middle" font-size="14" font-weight="900" fill="currentColor" font-family="system-ui,sans-serif">P</text>`,
  // Medical cross
  first_aid: `<path d="M8 3h4v5h5v4h-5v5H8v-5H3V8h5V3z" fill="currentColor"/>`,
  // WC
  toilets: `<text x="10" y="14" text-anchor="middle" font-size="9.5" font-weight="900" fill="currentColor" font-family="system-ui,sans-serif">WC</text>`,
  // Info i
  reception: `<circle cx="10" cy="5.5" r="1.6" fill="currentColor"/><rect x="8.6" y="8.5" width="2.8" height="8" rx="1" fill="currentColor"/>`,
  // Shield / security
  security: `<path d="M10 2.5L4 5v4.5c0 3.8 2.6 7.2 6 8.2 3.4-1 6-4.4 6-8.2V5l-6-2.5z" fill="currentColor"/>`,
};

export function zoneBadgeHtml(
  type: Schemas["ZoneType"],
  color: string,
  selected: boolean,
  countBadge?: number,
): string {
  const isFirstAid = type === "first_aid";
  const bg = isFirstAid ? "#FFFFFF" : color;
  const fg = isFirstAid ? "#A4161A" : "#FFFFFF";
  const border = selected ? "#000000" : isFirstAid ? "#A4161A" : "#FFFFFF";
  const borderW = selected ? 3 : 2;
  const pill =
    countBadge && countBadge > 0
      ? `<span style="position:absolute;top:-6px;right:-8px;min-width:18px;height:18px;padding:0 4px;border-radius:9999px;background:#D5B57B;color:#000000;border:1.5px solid #000000;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;">${countBadge}</span>`
      : "";
  return (
    `<div style="position:relative;width:32px;height:32px;border-radius:10px;background:${bg};color:${fg};` +
    `border:${borderW}px solid ${border};display:flex;align-items:center;justify-content:center;` +
    `box-shadow:0 2px 6px rgba(0,0,0,.32);">` +
    `<svg width="20" height="20" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${zoneGlyphs[type]}</svg>` +
    `${pill}</div>`
  );
}

export function clusterBadgeHtml(count: number, bg = "#5A3378"): string {
  return (
    `<div style="width:38px;height:38px;border-radius:9999px;background:${bg};color:#FFFFFF;` +
    `border:3px solid #D5B57B;display:flex;align-items:center;justify-content:center;` +
    `font-weight:800;font-size:13px;box-shadow:0 3px 8px rgba(0,0,0,.35);">+${count}</div>`
  );
}

/** Circular violet pennant pin + crisp white village pill label (matches mobile visitor mockup). */
export function fairPillHtml(label: string, active: boolean): string {
  const ring = active ? "#D5B57B" : "#FFFFFF";
  const ringW = active ? "3.5px" : "3px";
  const scale = active ? "transform:scale(1.08);" : "";
  const shadow = active
    ? "0 6px 18px rgba(90,51,120,.45)"
    : "0 4px 12px rgba(40,18,58,.28)";
  return (
    `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;width:128px;${scale}transition:transform .15s ease;">` +
    `<span style="width:46px;height:46px;border-radius:9999px;background:#5A3378;border:${ringW} solid ${ring};` +
    `display:flex;align-items:center;justify-content:center;box-shadow:${shadow};color:#FFFFFF;">` +
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `<path d="M5 20V4M5 4h12l-3 4 3 4H5"/>` +
    `</svg></span>` +
    `<span style="max-width:128px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;` +
    `padding:2px 10px;border-radius:9999px;background:#FFFFFF;color:#000000;font-weight:800;font-size:12px;` +
    `line-height:1.45;box-shadow:0 2px 8px rgba(40,18,58,.18);border:1px solid ${active ? "#D5B57B" : "#EADFD0"};">` +
    `${escapeHtml(label)}</span></div>`
  );
}

export function sitePillHtml(label: string, subtitle?: string): string {
  return (
    `<div style="display:inline-flex;flex-direction:column;align-items:center;padding:5px 12px;border-radius:12px;` +
    `background:#5A3378;color:#FFFFFF;border:2.5px solid #D5B57B;white-space:nowrap;` +
    `box-shadow:0 3px 10px rgba(0,0,0,.3);">` +
    `<span style="font-weight:800;font-size:13px;line-height:1.2;">${escapeHtml(label)}</span>` +
    (subtitle
      ? `<span style="font-weight:600;font-size:10.5px;color:#F3E9D6;line-height:1.2;">${escapeHtml(subtitle)}</span>`
      : "") +
    `</div>`
  );
}

/**
 * Compute an organic, padded convex hull around a set of GPS points so the fair's
 * perimeter wraps smoothly around its real footprint instead of a rigid rectangle.
 */
export function organicFootprint(points: LatLngTuple[], padRatio = 0.22): LatLngTuple[] {
  if (points.length < 3) return points;
  const sorted = [...points].sort((a, b) => (a[1] === b[1] ? a[0] - b[0] : a[1] - b[1]));
  const cross = (o: LatLngTuple, a: LatLngTuple, b: LatLngTuple) =>
    (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);

  const lower: LatLngTuple[] = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: LatLngTuple[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  if (hull.length < 3) return hull;

  // Expand slightly outward from centroid and insert rounded mid-points (Chaikin smoothing).
  const cx = hull.reduce((s, p) => s + p[0], 0) / hull.length;
  const cy = hull.reduce((s, p) => s + p[1], 0) / hull.length;
  const expanded: LatLngTuple[] = hull.map(([lat, lng]) => [
    cx + (lat - cx) * (1 + padRatio),
    cy + (lng - cy) * (1 + padRatio),
  ]);

  const smooth: LatLngTuple[] = [];
  for (let i = 0; i < expanded.length; i++) {
    const a = expanded[i];
    const b = expanded[(i + 1) % expanded.length];
    smooth.push([a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22]);
    smooth.push([a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]);
  }
  return smooth;
}
