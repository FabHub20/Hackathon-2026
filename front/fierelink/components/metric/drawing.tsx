import { useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import {
  corners,
  degrees,
  length,
  rotate,
  snap,
  validPoint,
  validRings,
  type Area,
  type Stand,
  type Point,
  type Tool,
  type Draft,
} from "./geometry";
import type { Camera, viewport } from "./view";
import type { Messages } from "./messages";

type Hit = { id: string; ring?: number; vertex?: number; action?: "rotate" | "resize" };
type Drag = { at: Point; hit?: Hit; camera: Camera; origin: Draft; moved: boolean };
type Props = {
  view: ReturnType<typeof viewport>;
  camera: Camera;
  setCamera: (v: Camera) => void;
  doc: Draft;
  update: (d: Draft) => void;
  select: (id: string) => void;
  selected: string;
  tool: Tool;
  points: Point[];
  click: (p: Point, close?: boolean, dimensions?: Pick<Stand, "width" | "depth">) => void;
  cancel: () => void;
  grid: boolean;
  template: Stand;
  source: { id: string; points: Point[]; name: string }[];
  t: Messages;
  fmt: (x: number) => string;
  error: (v: string) => void;
};
const path = (r: Point[]) => "M" + r.join("L") + "Z";
const midpoint = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function Label({ at, text, offset = 0 }: { at: Point; text: string; offset?: number }) {
  const width = text.length * 8.6 + 18;
  return (
    <g transform={`translate(${at[0]},${at[1] + offset})`} pointerEvents="none">
      <rect x={-width / 2} y="-12" width={width} height="24" rx="6" fill="#fff" stroke="#675779" />
      <text y="5" textAnchor="middle" fill="#31203e" fontSize="14" fontWeight="bold">
        {text}
      </text>
    </g>
  );
}
export function Drawing({
  view,
  camera,
  setCamera,
  doc,
  update,
  select,
  selected,
  tool,
  points,
  click,
  cancel,
  grid,
  template,
  source,
  t,
  fmt,
  error,
}: Props) {
  const { screen, local, width, height } = view;
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<Draft | null>(null);
  const [rectangle, outline] = useState<Stand | null>(null);
  const [hover, setHover] = useState<Point | null>(null);
  const current = preview ?? doc;
  function point(e: PointerEvent<SVGSVGElement>): Point {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function begin(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const target = e.target as SVGElement;
    const id = target.getAttribute("data-id");
    const hit: Hit | undefined =
      id && tool === "select" && !e.shiftKey
        ? {
            id,
            ring: target.dataset.ring === undefined ? undefined : Number(target.dataset.ring),
            vertex: Number(target.dataset.index),
            action: target.dataset.action as Hit["action"],
          }
        : undefined;
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { at: point(e), hit, camera, origin: doc, moved: false };
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary) return;
    const mouse = point(e),
      p = local(mouse),
      g = drag.current;
    if (!g) {
      setHover(p);
      return;
    }
    if (!g.moved && length(mouse, g.at) < 3) return;
    g.moved = true;
    if (tool === "stand") {
      const start = local(g.at);
      const [w, d] = rotate([p[0] - start[0], p[1] - start[1]], -template.angle);
      outline({
        ...template,
        x: snap((p[0] + start[0]) / 2),
        y: snap((p[1] + start[1]) / 2),
        width: Math.max(10, snap(Math.abs(w))),
        depth: Math.max(10, snap(Math.abs(d))),
      });
      return;
    }
    if (!g.hit) {
      const original = screen(g.camera.center);
      const next = local([original[0] + g.at[0] - mouse[0], original[1] + g.at[1] - mouse[1]]);
      if (validPoint(next)) setCamera({ ...camera, center: next });
      return;
    }
    setPreview(movedDraft(g, p));
  }
  function movedDraft(g: Drag, p: Point): Draft {
    const start = local(g.at),
      hit = g.hit!;
    const delta: Point = [snap(p[0] - start[0]), snap(p[1] - start[1])];
    if (g.origin.areas.some((a) => a.id === hit.id)) {
      const areas = g.origin.areas.map((a) =>
        a.id !== hit.id
          ? a
          : {
              ...a,
              rings: a.rings.map((r, k) =>
                hit.ring !== undefined && k !== hit.ring
                  ? r
                  : r.map((q, i): Point =>
                      hit.ring === undefined || i === hit.vertex ? [q[0] + delta[0], q[1] + delta[1]] : q,
                    ),
              ),
            },
      );
      return { ...g.origin, areas };
    }
    const stands = g.origin.stands.map((s) => {
      if (s.id !== hit.id) return s;
      if (hit.action === "rotate")
        return { ...s, angle: degrees(Math.round((Math.atan2(p[0] - s.x, p[1] - s.y) * 18000) / Math.PI)) };
      if (hit.action === "resize") {
        const [w, d] = rotate([p[0] - s.x, p[1] - s.y], -s.angle);
        const side = (n: number) => Math.max(10, Math.min(500000, snap(Math.abs(2 * n))));
        return { ...s, width: side(w), depth: side(d) };
      }
      return { ...s, x: s.x + delta[0], y: s.y + delta[1] };
    });
    return { ...g.origin, stands };
  }
  function end(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary) return;
    const g = drag.current;
    drag.current = null;
    setPreview(null);
    outline(null);
    if (!g) return;
    if (g.moved && tool === "stand" && rectangle) {
      if (Math.max(rectangle.width, rectangle.depth) > 500000) error(t.numeric);
      else click([rectangle.x, rectangle.y], false, { width: rectangle.width, depth: rectangle.depth });
      return;
    }
    if (g.moved) {
      if (g.hit) {
        const released = movedDraft(g, local(point(e)));
        const edit = released.areas.find((a) => a.id === g.hit?.id);
        if (edit && !validRings(edit.rings)) error(t.bad);
        else {
          update(released);
          select(g.hit.id);
        }
      }
      return;
    }
    if (g.hit) {
      select(g.hit.id);
      return;
    }
    const pos = point(e);
    click(local(pos), points.length >= 3 && length(pos, screen(points[0])) < 16);
  }
  function key(e: KeyboardEvent<SVGSVGElement>) {
    const step = e.shiftKey ? 100 : 10;
    const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
    const dy = e.key === "ArrowDown" ? -step : e.key === "ArrowUp" ? step : 0;
    if (e.key === "Escape") {
      e.preventDefault();
      drag.current = null;
      setPreview(null);
      outline(null);
      cancel();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      click(camera.center);
      return;
    }
    if (!dx && !dy) return;
    e.preventDefault();
    if (tool === "select" && doc.stands.some((s) => s.id === selected))
      update({
        ...doc,
        stands: doc.stands.map((s) => (s.id !== selected ? s : { ...s, x: s.x + dx, y: s.y + dy })),
      });
    else {
      const unit = Math.max(1, Math.round(3000 / view.pixels));
      const next: Point = [camera.center[0] + dx * unit, camera.center[1] + dy * unit];
      if (validPoint(next)) setCamera({ ...camera, center: next });
    }
  }
  const coords = (r: Point[]) => r.map(screen);
  const drawing = points.length > 0 && tool !== "select" && tool !== "stand";
  const trace = hover && drawing && !(tool === "ruler" && points.length === 2) ? [...points, hover] : points;
  function renderArea(a: Area) {
    const active = a.id === selected;
    const col = { boundary: "#17614d", excluded: "#a4161a", sector: "#633587" }[a.kind];
    return (
      <g key={a.id}>
        <path
          data-id={a.id}
          style={{ cursor: tool === "select" ? "grab" : "crosshair" }}
          d={a.rings.map((r) => path(coords(r))).join(" ")}
          fillRule="evenodd"
          stroke={col}
          strokeWidth={active ? 3 : 2}
          strokeDasharray={a.kind === "sector" ? "7 4" : ""}
          fill={a.kind === "excluded" ? "url(#forbidden)" : col}
          fillOpacity={a.kind === "excluded" ? 1 : active ? 0.21 : 0.12}
        />
        {active &&
          a.rings.map((r, k) =>
            coords(r).map(([x, y], i, all) => {
              const j = (i + 1) % r.length;
              return (
                <g key={k + "-" + i}>
                  {length(all[i], all[j]) > 72 && (
                    <Label at={midpoint(all[i], all[j])} text={fmt(length(r[i], r[j]) / 1000) + " m"} />
                  )}
                  <circle
                    data-id={a.id}
                    data-ring={k}
                    data-index={i}
                    cx={x}
                    cy={y}
                    r={8}
                    fill="white"
                    stroke={col}
                    strokeWidth={3}
                    style={{ cursor: tool === "select" ? "grab" : "crosshair" }}
                  />
                </g>
              );
            }),
          )}
      </g>
    );
  }
  function renderStand(s: Stand, ghost = false) {
    const active = s.id === selected || ghost;
    const box = coords(corners(s)),
      center = screen([s.x, s.y]);
    const [a, b, c] = box;
    const edge = midpoint(a, b);
    const ang = (s.angle * Math.PI) / 18000;
    const knob: Point = [edge[0] + Math.sin(ang) * 44, edge[1] - Math.cos(ang) * 44];
    return (
      <g key={s.id} opacity={ghost ? 0.65 : 1} pointerEvents={ghost ? "none" : "auto"}>
        <path
          data-id={s.id}
          d={path(box)}
          fill={active ? "#5a3378" : "#f2d89e"}
          fillOpacity=".92"
          stroke="#38204a"
          strokeWidth="2"
          style={{ cursor: tool === "select" ? "grab" : "crosshair" }}
        />
        {length(a, b) > 45 && length(b, c) > 21 && (
          <text
            x={center[0]}
            y={center[1] + 5}
            fontSize={14}
            textAnchor="middle"
            fontWeight="bold"
            fill={active ? "white" : "#321d47"}
            pointerEvents="none"
          >
            {s.name.slice(0, 12)}
          </text>
        )}
        {active && (
          <>
            <path d={`M${edge}L${knob}`} stroke="#452258" pointerEvents="none" />
            <Label
              at={[midpoint(c, box[3])[0] - Math.sin(ang) * 44, midpoint(c, box[3])[1] + Math.cos(ang) * 44]}
              text={fmt(s.width / 1000) + " m"}
            />
            <Label
              at={[midpoint(a, box[3])[0] - Math.cos(ang) * 46, midpoint(a, box[3])[1] - Math.sin(ang) * 46]}
              text={fmt(s.depth / 1000) + " m"}
            />
            {!ghost && (
              <>
                <circle
                  data-id={s.id}
                  data-action="rotate"
                  cx={knob[0]}
                  cy={knob[1]}
                  r="10"
                  stroke="#5a3378"
                  strokeWidth="3"
                  fill="white"
                  style={{ cursor: "grab" }}
                >
                  <title>{t.angle}</title>
                </circle>
                <rect
                  data-id={s.id}
                  data-action="resize"
                  x={c[0] - 8}
                  y={c[1] - 8}
                  width="16"
                  height="16"
                  rx="3"
                  stroke="#5a3378"
                  strokeWidth={3}
                  fill="white"
                  style={{ cursor: "nwse-resize" }}
                >
                  <title>
                    {t.w} · {t.d}
                  </title>
                </rect>
              </>
            )}
          </>
        )}
      </g>
    );
  }
  const tracePx = coords(trace);
  return (
    <svg
      className="work-plane"
      aria-label={t.metric}
      aria-describedby="metric-help"
      tabIndex={0}
      role="application"
      style={{ cursor: tool === "select" ? "grab" : "crosshair" }}
      width={width}
      height={height}
      onKeyDown={key}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerLeave={() => setHover(null)}
      onLostPointerCapture={() => {
        if (drag.current) {
          drag.current = null;
          setPreview(null);
          outline(null);
        }
      }}
      onPointerCancel={() => {
        drag.current = null;
        setPreview(null);
        outline(null);
      }}
    >
      <defs>
        <pattern
          id="forbidden"
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="10" height="10" fill="#ffe3db" fillOpacity=".6" />
          <path d="M0 0V10" stroke="#af4035" strokeWidth="4" />
        </pattern>
      </defs>
      {grid && <path d={view.grid} fill="none" stroke="#5a4666" opacity=".21" strokeWidth="1" />}
      <g pointerEvents="none">
        {source.map((g) =>
          g.points.length === 1 ? (
            <Label key={g.id} at={screen(g.points[0])} text={g.name} />
          ) : g.points.length >= 3 ? (
            <path
              key={g.id}
              d={path(coords(g.points))}
              fill="#59516922"
              stroke="#5d5467"
              strokeDasharray="5 6"
            />
          ) : null,
        )}
      </g>
      {current.areas.filter((a) => a.kind === "boundary").map(renderArea)}
      {current.areas.filter((a) => a.kind !== "boundary").map(renderArea)}
      {current.stands.map((s) => renderStand(s))}
      {tool === "stand" &&
        (rectangle || hover) &&
        renderStand(rectangle ?? { ...template, x: hover![0], y: hover![1] }, true)}
      {drawing && (
        <g pointerEvents="none">
          <polyline
            points={tracePx.join(" ")}
            fill="none"
            stroke="#46215d"
            strokeWidth="3"
            strokeDasharray="7 4"
          />
          {coords(points).map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i ? 5 : 9} fill="white" stroke="#5a3378" strokeWidth="3" />
          ))}
          {tracePx.length >= 2 && (
            <Label
              at={midpoint(tracePx.at(-1)!, tracePx.at(-2)!)}
              offset={-20}
              text={fmt(length(trace.at(-1)!, trace.at(-2)!) / 1000) + " m"}
            />
          )}
        </g>
      )}
      {tool !== "select" && (
        <path
          d={`M${width / 2 - 9} ${height / 2}h18m-9 -9v18`}
          stroke="#37223e"
          strokeWidth="2"
          opacity=".7"
          pointerEvents="none"
        />
      )}
    </svg>
  );
}
