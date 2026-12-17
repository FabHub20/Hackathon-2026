import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";

export function BaseMap({
  lon,
  lat,
  zoom,
  width,
  height,
  warning,
}: {
  lon: number;
  lat: number;
  zoom: number;
  width: number;
  height: number;
  warning: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<LeafletMap>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true,
      instance: LeafletMap | undefined;
    import("leaflet").then((L) => {
      if (!node.current || !alive) return;
      instance = L.map(node.current, {
        zoomControl: false,
        attributionControl: false,
        dragging: false,
        keyboard: false,
        touchZoom: false,
        boxZoom: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        zoomAnimation: false,
        fadeAnimation: false,
        maxZoom: 26,
      });
      L.tileLayer(process.env.NEXT_PUBLIC_OSM_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxNativeZoom: 19,
        maxZoom: 26,
        updateWhenIdle: true,
      })
        .on("tileerror", () => {
          if (alive) setError(true);
        })
        .addTo(instance);
      setMap(instance);
    });
    return () => {
      alive = false;
      instance?.remove();
    };
  }, []);
  useEffect(() => {
    if (map && width && height) {
      map.invalidateSize({ pan: false });
      map.setView([lat, lon], zoom, { animate: false });
    }
  }, [map, lon, lat, zoom, width, height]);
  return (
    <>
      <div ref={node} aria-hidden className="metric-bg" />
      {error && <span className="tile-warning">{warning}</span>}
      <a
        className="metric-credit"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap contributors
      </a>
    </>
  );
}
