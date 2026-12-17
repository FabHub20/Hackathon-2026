import type { Point, Projection } from "./geometry";
export type Camera = { center: Point; zoom: number };
export const initialCamera: Camera = { center: [0, 0], zoom: 19 };
export const zoomLimit = (z: number) => Math.min(26, Math.max(14, z));
const rad = Math.PI / 180;
function mercator([lng, lat]: Point, size: number): Point {
  return [(size * (lng + 180)) / 360, (size * (1 - Math.asinh(Math.tan(lat * rad)) / Math.PI)) / 2];
}
export function viewport(proj: Projection, cam: Camera, width: number, height: number) {
  const world = 256 * 2 ** cam.zoom;
  const center = proj.gps(cam.center);
  const [cx, cy] = mercator(center, world);
  const offsetX = Math.round(cx - width / 2),
    offsetY = Math.round(cy - height / 2);
  function screen(p: Point): Point {
    const [x, y] = mercator(proj.gps(p), world);
    return [x - offsetX, y - offsetY];
  }
  function local([u, v]: Point): Point {
    const lng = ((u + offsetX) * 360) / world - 180;
    const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (v + offsetY)) / world))) / rad;
    return proj.local(lng, lat);
  }
  const pixels = world / (40075016.686 * Math.cos(center[1] * rad));
  const step = [0.1, 0.5, 1, 5, 10, 25, 50, 100, 250, 500].find((n) => n * pixels >= 18) ?? 500;
  const grid: string[] = [];
  const [left, top] = local([0, 0]),
    [right, bottom] = local([width, height]);
  const stride = step * 1000;
  for (let x = Math.floor(left / stride) * stride; x <= right + stride; x += stride)
    grid.push("M" + screen([x, top + stride]) + "L" + screen([x, bottom - stride]));
  for (let y = Math.floor(bottom / stride) * stride; y <= top + stride; y += stride)
    grid.push("M" + screen([left - stride, y]) + "L" + screen([right + stride, y]));
  return { screen, local, pixels, step, grid: grid.join(" "), center, width, height };
}
export function fit(points: Point[], width: number, height: number, lat: number): Camera {
  if (!points.length) return initialCamera;
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(...xs) - x,
    h = Math.max(...ys) - y;
  const mpp = Math.max(w / Math.max(100, width - 150), h / Math.max(100, height - 175), 0.008 * 1000) / 1000;
  return {
    center: [x + w / 2, y + h / 2],
    zoom: zoomLimit(Math.floor(Math.log2((156543.034 * Math.cos(lat * rad)) / mpp))),
  };
}
