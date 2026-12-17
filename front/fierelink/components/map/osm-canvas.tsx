"use client";

import "leaflet/dist/leaflet.css";

import type L from "leaflet";
import { useEffect, useRef, useState } from "react";

import {
  renderDraftLayer,
  renderFairsLayer,
  renderFestivalPlanLayer,
  renderSitesLayer,
} from "@/components/map/osm-layers";
import type { Schemas } from "@/lib/api/types";
import {
  type BoundsTuple,
  DEFAULT_CORSICA_CENTER,
  type LatLngTuple,
  type MapGeometry,
  geometryPoints,
} from "@/lib/map-geometry";

export type MapZoneOverlay = {
  id: string;
  label: string;
  type: Schemas["ZoneType"];
  geometry: MapGeometry;
  standCount?: number;
};

export type MapStandOverlay = {
  id: string;
  number: string;
  label: string;
  geometry: MapGeometry;
  hasElectricity: boolean;
  tone?: "free" | "occupied" | "suggested" | "partner";
};

export type MapSiteMarker = {
  id: string;
  label: string;
  subtitle?: string;
  position: LatLngTuple;
};

export type MapFairMarker = {
  slug: string;
  label: string;
  position: LatLngTuple;
  isCurrent?: boolean;
};

export type InteractionMode = "inspect" | "pick-point" | "draw-rect" | "draw-polygon";

/**
 * Interactive OpenStreetMap canvas built on Leaflet with organic festival footprints,
 * SVG pictograms, and zoom-responsive level-of-detail + screen-space clustering.
 */
export function OsmCanvas({
  ariaLabel,
  center = DEFAULT_CORSICA_CENTER,
  zoom = 16,
  heightClass = "h-[28rem]",
  fairs = [],
  sites = [],
  zones = [],
  stands = [],
  selectedId,
  fitToContent = false,
  enableZoomLod = false,
  zoomHintLabels,
  mode = "inspect",
  draftPoint = null,
  draftRect = null,
  draftPolygon = null,
  selectedVertex = null,
  vertexLabelTemplate,
  onSelectFair,
  onZoomIntoFair,
  onSelectSite,
  onSelectZone,
  onSelectStand,
  onPickPoint,
  onDrawRect,
  onAddPolygonPoint,
  onSelectVertex,
  onMoveVertex,
}: {
  ariaLabel: string;
  center?: LatLngTuple;
  zoom?: number;
  heightClass?: string;
  fairs?: MapFairMarker[];
  sites?: MapSiteMarker[];
  zones?: MapZoneOverlay[];
  stands?: MapStandOverlay[];
  selectedId?: string | null;
  fitToContent?: boolean;
  enableZoomLod?: boolean;
  zoomHintLabels?: { fairs: string; sites: string; zones: string; stands: string };
  mode?: InteractionMode;
  draftPoint?: LatLngTuple | null;
  draftRect?: BoundsTuple | null;
  draftPolygon?: LatLngTuple[] | null;
  selectedVertex?: number | null;
  /** Accessible name of a polygon vertex, with an {index} placeholder (1-based). */
  vertexLabelTemplate?: string;
  onSelectFair?: (slug: string) => void;
  onZoomIntoFair?: (slug: string, zoom: number) => void;
  onSelectSite?: (siteId: string) => void;
  onSelectZone?: (id: string, moved?: MapGeometry) => void;
  onSelectStand?: (id: string, moved?: MapGeometry) => void;
  onPickPoint?: (point: LatLngTuple) => void;
  onDrawRect?: (bounds: BoundsTuple) => void;
  onAddPolygonPoint?: (point: LatLngTuple) => void;
  onSelectVertex?: (index: number) => void;
  onMoveVertex?: (index: number, point: LatLngTuple) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const firstCornerRef = useRef<LatLngTuple | null>(null);
  const [firstCorner, setFirstCorner] = useState<LatLngTuple | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(zoom);
  const [ready, setReady] = useState(false);

  const callbacksRef = useRef({
    onSelectFair,
    onZoomIntoFair,
    onSelectSite,
    onSelectZone,
    onSelectStand,
    onPickPoint,
    onDrawRect,
    onAddPolygonPoint,
    onSelectVertex,
    onMoveVertex,
    fairs,
    mode,
  });
  useEffect(() => {
    callbacksRef.current = {
      onSelectFair,
      onZoomIntoFair,
      onSelectSite,
      onSelectZone,
      onSelectStand,
      onPickPoint,
      onDrawRect,
      onAddPolygonPoint,
      onSelectVertex,
      onMoveVertex,
      fairs,
      mode,
    };
    if (mode !== "draw-rect") firstCornerRef.current = null;
  }, [
    onSelectFair,
    onZoomIntoFair,
    onSelectSite,
    onSelectZone,
    onSelectStand,
    onPickPoint,
    onDrawRect,
    onAddPolygonPoint,
    onSelectVertex,
    onMoveVertex,
    fairs,
    mode,
  ]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;
      leafletRef.current = leaflet;

      const map = leaflet.map(containerRef.current, { center, zoom, scrollWheelZoom: true });
      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 20,
          attribution: "&copy; OpenStreetMap contributors",
        })
        .addTo(map);

      // Escape hides the hover tooltips of zones and stands (RGAA 10.13).
      const closeTooltips = (event: KeyboardEvent) => {
        if (event.key === "Escape") map.eachLayer((layer) => void layer.closeTooltip());
      };
      document.addEventListener("keydown", closeTooltips);
      map.on("unload", () => document.removeEventListener("keydown", closeTooltips));

      const group = leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;

      map.on("zoomend", () => {
        const nextZoom = Math.round(map.getZoom());
        setCurrentZoom(nextZoom);
        const current = callbacksRef.current;
        if (nextZoom >= 11 && current.onZoomIntoFair && current.fairs.length > 0) {
          const bounds = map.getBounds();
          const visible = current.fairs.filter((f) => bounds.contains(f.position));
          if (visible.length === 1) current.onZoomIntoFair(visible[0].slug, nextZoom);
        }
      });

      map.on("click", (event: L.LeafletMouseEvent) => {
        const point: LatLngTuple = [
          Number(event.latlng.lat.toFixed(6)),
          Number(event.latlng.lng.toFixed(6)),
        ];
        const current = callbacksRef.current;
        if (current.mode === "pick-point") {
          current.onPickPoint?.(point);
        } else if (current.mode === "draw-polygon") {
          current.onAddPolygonPoint?.(point);
        } else if (current.mode === "draw-rect") {
          if (!firstCornerRef.current) {
            firstCornerRef.current = point;
            setFirstCorner(point);
          } else {
            const a = firstCornerRef.current;
            const bounds: BoundsTuple = [
              [Math.min(a[0], point[0]), Math.min(a[1], point[1])],
              [Math.max(a[0], point[0]), Math.max(a[1], point[1])],
            ];
            firstCornerRef.current = null;
            setFirstCorner(null);
            current.onDrawRect?.(bounds);
          }
        }
      });

      setCurrentZoom(Math.round(map.getZoom()));
      setReady(true);
    }
    void init();
    return () => {
      active = false;
      mapRef.current?.stop();
      mapRef.current?.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const centerLat = center[0];
  const centerLng = center[1];
  const contentKey = `${fairs.map((f) => f.slug).join(",")}|${zones.map((z) => z.id).join(",")}|${stands.map((s) => s.id).join(",")}`;
  useEffect(() => {
    const leaflet = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !leaflet || !map) return;

    if (fitToContent && !selectedId) {
      const allPts: LatLngTuple[] = [
        ...zones.flatMap((z) => geometryPoints(z.geometry)),
        ...stands.flatMap((s) => geometryPoints(s.geometry)),
        ...(zones.length === 0 ? fairs.map((f) => f.position) : []),
      ];
      if (allPts.length >= 2) {
        map.fitBounds(leaflet.latLngBounds(allPts), { padding: [44, 44], maxZoom: 18 });
        return;
      }
    }
    map.setView([centerLat, centerLng], zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, centerLat, centerLng, zoom, fitToContent, contentKey]);

  const isOverviewOnly = fairs.length > 0 && sites.length === 0 && zones.length === 0;
  const lodLevel: "fairs" | "sites" | "zones" | "stands" = !enableZoomLod
    ? "stands"
    : isOverviewOnly || (currentZoom <= 11 && fairs.length > 0)
      ? "fairs"
      : currentZoom <= 14 && sites.length > 0
        ? "sites"
        : currentZoom <= 16
          ? "zones"
          : "stands";

  useEffect(() => {
    const leaflet = leafletRef.current;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!ready || !leaflet || !map || !group) return;

    // Re-rendering replaces every marker, so keyboard focus on a vertex has to be put back.
    const focusedVertex = document.activeElement?.closest("[data-polygon-vertex]");
    const focusIndex = focusedVertex ? Number(focusedVertex.getAttribute("data-polygon-vertex")) : null;
    group.clearLayers();
    if (lodLevel === "fairs") {
      renderFairsLayer(leaflet, map, group, fairs, currentZoom, (slug) =>
        callbacksRef.current.onSelectFair?.(slug),
      );
      return;
    }
    if (lodLevel === "sites") {
      renderSitesLayer(leaflet, map, group, sites, zones, (siteId) =>
        callbacksRef.current.onSelectSite?.(siteId),
      );
      return;
    }
    renderFestivalPlanLayer({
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
      editable: !!onPickPoint && !!onDrawRect,
      isInspectMode: () => callbacksRef.current.mode === "inspect",
      onSelectZone: (id, moved) => callbacksRef.current.onSelectZone?.(id, moved),
      onSelectStand: (id, moved) => callbacksRef.current.onSelectStand?.(id, moved),
    });
    renderDraftLayer(leaflet, map, group, mode, draftPoint, firstCorner, draftRect, draftPolygon, {
      selected: selectedVertex,
      focusIndex,
      labelTemplate: vertexLabelTemplate,
      onSelect: (index) => callbacksRef.current.onSelectVertex?.(index),
      onMove: (index, point) => callbacksRef.current.onMoveVertex?.(index, point),
    });
  }, [
    ready,
    currentZoom,
    lodLevel,
    enableZoomLod,
    fairs,
    sites,
    zones,
    stands,
    selectedId,
    draftPoint,
    draftRect,
    draftPolygon,
    selectedVertex,
    vertexLabelTemplate,
    firstCorner,
    onPickPoint,
    onDrawRect,
    mode,
  ]);

  const hintText = enableZoomLod && zoomHintLabels ? zoomHintLabels[lodLevel] : undefined;

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={`relative w-full overflow-hidden rounded-[18px] border border-track ${heightClass} ${
        mode === "inspect" ? "" : "cursor-crosshair"
      }`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {hintText && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg border-2 border-primary bg-bg-main/95 px-3 py-1.5 text-sm font-semibold text-text-dark shadow">
          {hintText}
        </div>
      )}
    </div>
  );
}
