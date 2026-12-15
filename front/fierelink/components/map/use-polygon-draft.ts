import { useState } from "react";

import type { LatLngTuple, MapGeometry } from "@/lib/map-geometry";

/**
 * Points of the zone polygon being drawn or reshaped. A selected vertex turns the next map click
 * into a move instead of a new point; the zone geometry only exists once there are 3 points.
 */
export function usePolygonDraft(onGeometry: (geometry: MapGeometry | null) => void) {
  const [points, setPointsState] = useState<LatLngTuple[]>([]);
  const [selectedVertex, setSelectedVertex] = useState<number | null>(null);

  function commit(next: LatLngTuple[]) {
    setPointsState(next);
    onGeometry(next.length >= 3 ? { type: "polygon", points: next } : null);
  }

  function moveVertex(index: number, point: LatLngTuple) {
    commit(points.map((current, i) => (i === index ? point : current)));
    setSelectedVertex(null);
  }

  return {
    points,
    selectedVertex,
    /** Replaces the draft without touching the zone geometry (loading a zone, switching shape). */
    reset(next: LatLngTuple[] = []) {
      setPointsState(next);
      setSelectedVertex(null);
    },
    clickAt(point: LatLngTuple) {
      if (selectedVertex !== null) {
        moveVertex(selectedVertex, point);
        return;
      }
      commit([...points, point]);
    },
    moveVertex,
    selectVertex(index: number) {
      setSelectedVertex((current) => (current === index ? null : index));
    },
    deselect() {
      setSelectedVertex(null);
    },
    removeSelected() {
      if (selectedVertex === null) return;
      commit(points.filter((_, i) => i !== selectedVertex));
      setSelectedVertex(null);
    },
    undo() {
      commit(points.slice(0, -1));
      setSelectedVertex(null);
    },
    clear() {
      setPointsState([]);
      setSelectedVertex(null);
      onGeometry(null);
    },
  };
}
