import { useEffect, useRef, useState } from "react";
import { Crosshair, Minus, Plus, Grid2x2, Map as MapIcon, DraftingCompass } from "lucide-react";
import { BaseMap } from "./basemap";
import { Drawing } from "./drawing";
import { viewport, zoomLimit, type Camera } from "./view";
import type { Projection } from "./geometry";
import type { ComponentProps } from "react";

export function Workbench({
  proj,
  frame,
  fitAll,
  ...draw
}: Omit<ComponentProps<typeof Drawing>, "view" | "grid"> & {
  proj: Projection;
  frame: (w: number, h: number) => void;
  fitAll: () => void;
}) {
  const { camera, setCamera, t, fmt } = draw;
  const [map, show] = useState(true),
    [grid, toggle] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const [[w, h], size] = useState([0, 0]);
  useEffect(() => {
    const node = ref.current!;
    const observer = new ResizeObserver(() => {
      size([node.clientWidth, node.clientHeight]);
      frame(node.clientWidth, node.clientHeight);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [frame]);
  const view = viewport(proj, camera, w, h);
  const scale = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => view.pixels * n >= 48) ?? 500;
  function zoom(z: number) {
    setCamera({ ...camera, zoom: zoomLimit(z) });
  }
  useEffect(() => {
    const node = ref.current!;
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      const zoom = zoomLimit(camera.zoom - Math.sign(e.deltaY));
      if (camera.zoom === zoom) return;
      const box = node.getBoundingClientRect();
      const factor = 1 - 2 ** (camera.zoom - zoom);
      const center = view.local([
        w / 2 + (e.clientX - box.left - w / 2) * factor,
        h / 2 + (e.clientY - box.top - h / 2) * factor,
      ]);
      if (Math.hypot(...center) < 2000000) setCamera({ center, zoom } as Camera);
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [camera, h, w, view, setCamera]);
  return (
    <div ref={ref} className="sheet">
      {w > 0 && map && (
        <BaseMap
          lat={view.center[1]}
          lon={view.center[0]}
          zoom={camera.zoom}
          width={w}
          height={h}
          warning={t.noTiles}
        />
      )}
      {w > 0 && <Drawing {...draw} view={view} grid={grid} />}
      <div className="switch">
        <button aria-pressed={map} onClick={() => show(true)}>
          <MapIcon />
          {t.map}
        </button>
        <button aria-pressed={!map} onClick={() => show(false)}>
          <DraftingCompass />
          {t.flat}
        </button>
      </div>
      <div className="zoom">
        <button
          title={t.plus}
          aria-label={t.plus}
          disabled={camera.zoom === 26}
          onClick={() => zoom(camera.zoom + 1)}
        >
          <Plus />
        </button>
        <button
          title={t.minus}
          aria-label={t.minus}
          disabled={camera.zoom === 14}
          onClick={() => zoom(camera.zoom - 1)}
        >
          <Minus />
        </button>
        <button title={t.center} aria-label={t.center} onClick={fitAll}>
          <Crosshair />
        </button>
        <button title={t.grid} aria-label={t.grid} aria-pressed={grid} onClick={() => toggle(!grid)}>
          <Grid2x2 />
        </button>
      </div>
      <span className="north">N</span>
      <div className="scale">
        <span style={{ width: view.pixels * scale }}>{fmt(scale)} m</span>
        {grid && (
          <small>
            {t.grid} · {fmt(view.step)} m
          </small>
        )}
      </div>
    </div>
  );
}
