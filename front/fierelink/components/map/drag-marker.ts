import type L from "leaflet";
import type { LatLngTuple, MapGeometry } from "@/lib/map-geometry";

export function translateGeometry(shape: MapGeometry, from: LatLngTuple, to: L.LatLng): MapGeometry {
  const offset = ([lat, lng]: LatLngTuple): LatLngTuple => [
    Number((lat + (to.lat - from[0])).toFixed(7)),
    Number((lng + (to.lng - from[1])).toFixed(7)),
  ];
  if (shape.type === "polygon") return { type: "polygon", points: shape.points.map(offset) };
  if (shape.type === "rect")
    return { type: "rect", bounds: [offset(shape.bounds[0]), offset(shape.bounds[1])] };
  const [lat, lng] = offset([shape.lat, shape.lng]);
  return { type: "point", lat, lng };
}

// Only editor markers receive this behavior. Release stages the edit in the existing form.
export function dragMarker(
  marker: L.Marker,
  center: LatLngTuple,
  geometry: MapGeometry,
  drop: (next: MapGeometry) => void,
  shape?: L.Polygon | L.Circle,
) {
  marker.dragging?.enable();
  const element = marker.getElement();
  if (element) element.style.cursor = "grab";
  marker.on("dragstart", () => {
    marker.closeTooltip();
    if (element) element.style.cursor = "grabbing";
  });
  marker.on("drag", () => {
    if (!shape) return;
    const next = translateGeometry(geometry, center, marker.getLatLng());
    if ("setLatLngs" in shape) {
      if (next.type === "polygon") shape.setLatLngs(next.points);
      if (next.type === "rect") (shape as L.Rectangle).setBounds(next.bounds);
    } else if (next.type === "point") shape.setLatLng([next.lat, next.lng]);
  });
  marker.on("dragend", () => {
    if (element) element.style.cursor = "grab";
    drop(translateGeometry(geometry, center, marker.getLatLng()));
  });
}
