import { dragMarker } from "./drag-marker";
import type L from "leaflet";

import {
  clusterBadgeHtml,
  escapeHtml,
  fairPillHtml,
  organicFootprint,
  sitePillHtml,
  zoneBadgeHtml,
} from "@/components/map/map-icons";
import type {
  InteractionMode,
  MapFairMarker,
  MapSiteMarker,
  MapStandOverlay,
  MapZoneOverlay,
} from "@/components/map/osm-canvas";
import { fill } from "@/lib/i18n/format";
import {
  type MapGeometry,
  type BoundsTuple,
  type LatLngTuple,
  geometryCenter,
  geometryPoints,
  zoneColors,
} from "@/lib/map-geometry";

// Screen distance an arrow key moves a polygon vertex: visible at any zoom, fine enough to adjust.
const VERTEX_NUDGE_PX = 6;

type ClusterItem<T> = { pos: LatLngTuple; data: T };
type ClusterGroup<T> = { center: LatLngTuple; items: ClusterItem<T>[] };

const standToneColors: Record<
  NonNullable<MapStandOverlay["tone"]>,
  { bg: string; fg: string; border: string }
> = {
  free: { bg: "#FFFFFF", fg: "#5A3378", border: "#5A3378" },
  occupied: { bg: "#5A3378", fg: "#FFFFFF", border: "#000000" },
  suggested: { bg: "#D5B57B", fg: "#000000", border: "#5A3378" },
  partner: { bg: "#1B5E20", fg: "#FFFFFF", border: "#000000" },
};

/** Screen-space greedy clustering so overlapping markers automatically group on zoom out. */
function clusterByPixels<T>(
  map: L.Map,
  items: ClusterItem<T>[],
  radiusPx: number,
): ClusterGroup<T>[] {
  if (radiusPx <= 0) {
    return items.map((item) => ({ center: item.pos, items: [item] }));
  }
  const groups: { px: L.Point; items: ClusterItem<T>[] }[] = [];
  for (const item of items) {
    const pt = map.latLngToContainerPoint(item.pos);
    const match = groups.find((g) => g.px.distanceTo(pt) < radiusPx);
    if (match) match.items.push(item);
    else groups.push({ px: pt, items: [item] });
  }
  return groups.map((g) => ({
    center: [
      g.items.reduce((s, it) => s + it.pos[0], 0) / g.items.length,
      g.items.reduce((s, it) => s + it.pos[1], 0) / g.items.length,
    ],
    items: g.items,
  }));
}

/** Accessible name of a group marker (several places drawn as one badge), in the page's language. */
function clusterTitle(count: number): string {
  const lang = typeof document === "undefined" ? "fr" : document.documentElement.lang;
  if (lang === "en") return `${count} places, zoom in`;
  if (lang === "it") return `${count} luoghi, ingrandisci`;
  return `${count} lieux, agrandir`;
}

export function renderFairsLayer(
  leaflet: typeof L,
  map: L.Map,
  group: L.LayerGroup,
  fairs: MapFairMarker[],
  currentZoom: number,
  onSelectFair?: (slug: string) => void,
) {
  const clusters = clusterByPixels(
    map,
    fairs.map((f) => ({ pos: f.position, data: f })),
    48,
  );
  for (const cluster of clusters) {
    if (cluster.items.length === 1) {
      const fair = cluster.items[0].data;
      const icon = leaflet.divIcon({
        className: "",
        iconSize: [128, 74],
        iconAnchor: [64, 24],
        html: fairPillHtml(fair.label, Boolean(fair.isCurrent)),
      });
      leaflet
        .marker(fair.position, { icon, title: fair.label })
        .on("click", () => {
          if (fair.isCurrent && onSelectFair) {
            onSelectFair(fair.slug);
          } else if (fair.isCurrent) {
            map.flyTo(fair.position, 17, { duration: 0.6 });
          } else {
            onSelectFair?.(fair.slug);
          }
        })
        .addTo(group);
    } else {
      const icon = leaflet.divIcon({
        className: "",
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        html: clusterBadgeHtml(cluster.items.length),
      });
      leaflet
        .marker(cluster.center, { icon, title: clusterTitle(cluster.items.length) })
        .on("click", () => map.flyTo(cluster.center, Math.min(currentZoom + 2, 13)))
        .addTo(group);
    }
  }
}

export function renderSitesLayer(
  leaflet: typeof L,
  map: L.Map,
  group: L.LayerGroup,
  sites: MapSiteMarker[],
  zones: MapZoneOverlay[],
  onSelectSite?: (siteId: string) => void,
) {
  const zonePoints = zones.flatMap((z) => geometryPoints(z.geometry));
  if (zonePoints.length >= 3) {
    leaflet
      .polygon(organicFootprint(zonePoints, 0.25), {
        color: "#5A3378",
        fillColor: "#D5B57B",
        fillOpacity: 0.28,
        weight: 2.5,
        lineJoin: "round",
        interactive: false,
      })
      .addTo(group);
  }
  for (const site of sites) {
    const icon = leaflet.divIcon({
      className: "",
      iconAnchor: [60, 22],
      html: sitePillHtml(site.label, site.subtitle),
    });
    leaflet
      .marker(site.position, { icon, title: site.label })
      .on("click", () => {
        onSelectSite?.(site.id);
        map.flyTo(site.position, 17, { duration: 0.6 });
      })
      .addTo(group);
  }
}

export function renderFestivalPlanLayer({
  leaflet,
  map,
  group,
  sites,
  zones,
  stands,
  selectedId,
  currentZoom,
  lodLevel,
  enableZoomLod,
  editable,
  isInspectMode,
  onSelectZone,
  onSelectStand,
}: {
  leaflet: typeof L;
  map: L.Map;
  group: L.LayerGroup;
  sites: MapSiteMarker[];
  zones: MapZoneOverlay[];
  stands: MapStandOverlay[];
  selectedId?: string | null;
  currentZoom: number;
  lodLevel: "zones" | "stands";
  enableZoomLod: boolean;
  editable: boolean;
  isInspectMode: () => boolean;
  onSelectZone?: (id: string, moved?: MapGeometry) => void;
  onSelectStand?: (id: string, moved?: MapGeometry) => void;
}) {
  const allZonePts = zones.flatMap((z) => geometryPoints(z.geometry));
  if (allZonePts.length >= 3) {
    leaflet
      .polygon(organicFootprint(allZonePts, 0.16), {
        color: "#5A3378",
        fillColor: "#F3E9D6",
        fillOpacity: 0.45,
        weight: 2.5,
        lineJoin: "round",
        smoothFactor: 2,
        interactive: false,
      })
      .addTo(group);
  } else if (zones.length === 0) {
    for (const site of sites) {
      const icon = leaflet.divIcon({
        className: "",
        iconAnchor: [55, 20],
        html: sitePillHtml(site.label, site.subtitle),
      });
      leaflet.marker(site.position, { icon, title: site.label, keyboard: false }).addTo(group);
    }
  }

  const shapes = new Map<string, L.Polygon | L.Circle>();
  for (const zone of zones) {
    const style = zoneColors[zone.type];
    const isSelected = selectedId === zone.id;
    const shapeOptions = {
      color: isSelected ? "#000000" : style.stroke,
      fillColor: style.fill,
      fillOpacity: isSelected ? 0.38 : 0.2,
      weight: isSelected ? 3.5 : 2,
      lineJoin: "round" as const,
      smoothFactor: 1.5,
    };
    const layer =
      zone.geometry.type === "polygon"
        ? leaflet.polygon(zone.geometry.points, shapeOptions)
        : zone.geometry.type === "rect"
          ? leaflet.rectangle(zone.geometry.bounds, shapeOptions)
          : leaflet.circle([zone.geometry.lat, zone.geometry.lng], {
              radius: 16,
              ...shapeOptions,
            });
    shapes.set(zone.id, layer);
    layer.bindTooltip(escapeHtml(zone.label), { sticky: true });
    layer.on("click", (ev) => {
      if (isInspectMode()) {
        leaflet.DomEvent.stopPropagation(ev);
        onSelectZone?.(zone.id);
      }
    });
    layer.addTo(group);
  }

  const zoneClusters = clusterByPixels(
    map,
    zones.map((z) => ({ pos: geometryCenter(z.geometry), data: z })),
    enableZoomLod ? 38 : 0,
  );
  for (const cluster of zoneClusters) {
    if (cluster.items.length === 1) {
      const zone = cluster.items[0].data;
      const style = zoneColors[zone.type];
      const isSelected = selectedId === zone.id;
      const showCount = lodLevel === "zones" ? zone.standCount : undefined;
      const icon = leaflet.divIcon({
        className: "",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        html: zoneBadgeHtml(zone.type, style.stroke, isSelected, showCount),
      });
      const badge = leaflet
        .marker(cluster.center, { icon, title: zone.label, interactive: isInspectMode() || (editable && isSelected), keyboard: isInspectMode() })
        .bindTooltip(escapeHtml(zone.label), { direction: "top", offset: [0, -16] })
        .on("click", (ev) => {
          if (isInspectMode()) {
            leaflet.DomEvent.stopPropagation(ev);
            onSelectZone?.(zone.id);
          }
        })
        .addTo(group);
      if (editable && (isInspectMode() || isSelected)) {
        dragMarker(badge, cluster.center, zone.geometry, (next) => onSelectZone?.(zone.id, next), shapes.get(zone.id));
      }
    } else {
      const icon = leaflet.divIcon({
        className: "",
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        html: clusterBadgeHtml(cluster.items.length),
      });
      leaflet
        .marker(cluster.center, { icon, title: clusterTitle(cluster.items.length) })
        .on("click", () => map.flyTo(cluster.center, Math.min(currentZoom + 2, 18)))
        .addTo(group);
    }
  }

  if (lodLevel === "stands") {
    const standClusters = clusterByPixels(
      map,
      stands.map((s) => ({ pos: geometryCenter(s.geometry), data: s })),
      enableZoomLod ? 30 : 0,
    );
    for (const cluster of standClusters) {
      if (cluster.items.length === 1) {
        const stand = cluster.items[0].data;
        const tone = standToneColors[stand.tone ?? "free"];
        const isSelected = selectedId === stand.id;
        const icon = leaflet.divIcon({
          className: "",
          iconSize: [48, 26],
          iconAnchor: [24, 13],
          html: `<div style="min-width:42px;height:26px;padding:0 6px;border-radius:9999px;background:${tone.bg};color:${tone.fg};border:${isSelected ? "3px solid #000000" : `2px solid ${tone.border}`};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11.5px;box-shadow:0 2px 5px rgba(0,0,0,.28);white-space:nowrap;">${escapeHtml(stand.number)}</div>`,
        });
        const badge = leaflet
          .marker(cluster.center, { icon, title: `${stand.number} ${stand.label}` })
          .bindTooltip(escapeHtml(stand.label), { direction: "top" })
          .on("click", (ev) => {
            if (isInspectMode()) {
              leaflet.DomEvent.stopPropagation(ev);
              onSelectStand?.(stand.id);
            }
          })
          .addTo(group);
        if (editable && (isInspectMode() || isSelected)) {
          dragMarker(badge, cluster.center, stand.geometry, (next) => onSelectStand?.(stand.id, next));
        }
      } else {
        const icon = leaflet.divIcon({
          className: "",
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          html: clusterBadgeHtml(cluster.items.length, "#5A3378"),
        });
        leaflet
          .marker(cluster.center, { icon, title: clusterTitle(cluster.items.length) })
          .on("click", () => map.flyTo(cluster.center, Math.min(currentZoom + 2, 19)))
          .addTo(group);
      }
    }
  }
}

export function renderDraftLayer(
  leaflet: typeof L,
  map: L.Map,
  group: L.LayerGroup,
  mode: InteractionMode,
  draftPoint: LatLngTuple | null,
  firstCorner: LatLngTuple | null,
  draftRect: BoundsTuple | null,
  draftPolygon: LatLngTuple[] | null,
  vertices: {
    selected: number | null;
    /** Vertex that had keyboard focus before the redraw, to focus again. */
    focusIndex: number | null;
    labelTemplate?: string;
    onSelect: (index: number) => void;
    onMove: (index: number, point: LatLngTuple) => void;
  },
) {
  if (draftPoint) {
    leaflet
      .circleMarker(draftPoint, {
        radius: 10,
        color: "#000000",
        fillColor: "#D5B57B",
        fillOpacity: 0.9,
        weight: 3,
      })
      .addTo(group);
  }
  if (firstCorner && mode === "draw-rect") {
    leaflet
      .circleMarker(firstCorner, {
        radius: 8,
        color: "#5A3378",
        fillColor: "#D5B57B",
        fillOpacity: 0.95,
        weight: 3,
      })
      .addTo(group);
  }
  if (draftRect) {
    leaflet
      .rectangle(draftRect, {
        color: "#5A3378",
        fillColor: "#D5B57B",
        fillOpacity: 0.35,
        weight: 3,
        dashArray: "6 6",
      })
      .addTo(group);
  }
  if (draftPolygon && draftPolygon.length > 0) {
    draftPolygon.forEach((pt, index) => {
      if (mode !== "draw-polygon") {
        leaflet
          .circleMarker(pt, {
            radius: 6,
            color: "#5A3378",
            fillColor: "#D5B57B",
            fillOpacity: 0.95,
            weight: 2,
          })
          .addTo(group);
        return;
      }
      renderPolygonVertex(leaflet, map, group, pt, index, vertices);
    });
    if (draftPolygon.length >= 3) {
      leaflet
        .polygon(draftPolygon, {
          color: "#5A3378",
          fillColor: "#D5B57B",
          fillOpacity: 0.35,
          weight: 3,
          dashArray: "6 6",
        })
        .addTo(group);
    } else if (draftPolygon.length === 2) {
      leaflet.polyline(draftPolygon, { color: "#5A3378", weight: 3, dashArray: "6 6" }).addTo(group);
    }
  }
}

const vertexNudgePx: Record<string, [number, number]> = {
  ArrowUp: [0, -VERTEX_NUDGE_PX],
  ArrowDown: [0, VERTEX_NUDGE_PX],
  ArrowLeft: [-VERTEX_NUDGE_PX, 0],
  ArrowRight: [VERTEX_NUDGE_PX, 0],
};

function roundLatLng({ lat, lng }: L.LatLng): LatLngTuple {
  return [Number(lat.toFixed(6)), Number(lng.toFixed(6))];
}

/**
 * Numbered vertex of the zone being drawn. Mouse: drag it, or click it then click the map.
 * Keyboard: Enter or Space selects it, arrow keys move it (Leaflet only makes it focusable).
 */
function renderPolygonVertex(
  leaflet: typeof L,
  map: L.Map,
  group: L.LayerGroup,
  point: LatLngTuple,
  index: number,
  vertices: Parameters<typeof renderDraftLayer>[8],
) {
  const isSelected = vertices.selected === index;
  const size = isSelected ? 30 : 24;
  const icon = leaflet.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${isSelected ? "#5A3378" : "#D5B57B"};color:${isSelected ? "#FFFFFF" : "#000000"};border:${isSelected ? "3px solid #000000" : "2px solid #5A3378"};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;box-shadow:0 2px 5px rgba(0,0,0,.3);cursor:grab;">${index + 1}</div>`,
  });
  const label = vertices.labelTemplate ? fill(vertices.labelTemplate, { index: index + 1 }) : "";
  const marker = leaflet
    .marker(point, { icon, draggable: true, keyboard: true, title: label, zIndexOffset: 1000 })
    .on("click", (ev) => {
      leaflet.DomEvent.stopPropagation(ev);
      vertices.onSelect(index);
    })
    .on("dragend", () => vertices.onMove(index, roundLatLng(marker.getLatLng())))
    .addTo(group);
  const element = marker.getElement();
  if (!element) return;
  element.setAttribute("data-polygon-vertex", String(index));
  if (label) element.setAttribute("aria-label", label);
  element.setAttribute("aria-pressed", String(isSelected));
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      vertices.onSelect(index);
      return;
    }
    const nudge = vertexNudgePx[event.key];
    if (!nudge) return;
    event.preventDefault();
    const target = map.latLngToContainerPoint(point).add(leaflet.point(nudge));
    vertices.onMove(index, roundLatLng(map.containerPointToLatLng(target)));
  });
  if (vertices.focusIndex === index) element.focus({ preventScroll: true });
}
