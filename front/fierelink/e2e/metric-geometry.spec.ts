import { test, expect } from "@playwright/test";
import {
  corners,
  defaults,
  projection,
  readGeoJSON,
  stats,
  surface,
  validRings,
  type Point,
} from "../components/metric/geometry";
const p = projection({ lon: 9.031828, lat: 42.080463 });
test("local millimetres match PROJ WGS84 and round trip", () => {
  expect(p.local(9.032828, 42.081463)).toEqual([82745, 111075]);
  expect(p.local(...p.gps([-45678, 123456]))).toEqual([-45678, 123456]);
  for (const angle of [0, 3700, 9000, 35999])
    expect(surface([corners({ ...defaults, angle, x: 111075, y: -5600 })])).toBeCloseTo(2.5, 8);
});
test("GeoJSON holes and overlapping exclusions count only once", () => {
  const ring = (start: number, end: number) =>
    [
      [start, start],
      [start, end],
      [end, end],
      [end, start],
      [start, start],
    ].map((v) => p.gps(v as Point));
  const read = (coordinates: number[][][][]) =>
    readGeoJSON(JSON.stringify({ type: "MultiPolygon", coordinates }), p, "Test");
  const land = read([[ring(0, 10000), ring(1000, 3000)], [ring(20000, 21000)]]);
  expect(stats([land[0]])).toEqual({ gross: 100, useful: 96, outline: 40, inner: 8 });
  const excluded = read([[ring(4000, 6000)]])[0];
  expect(stats([...land, ...[excluded, excluded].map((a) => ({ ...a, kind: "excluded" as const }))])).toEqual(
    { gross: 101, useful: 93, outline: 44, inner: 16 },
  );
  expect(() => read([[ring(0, 10000).slice(1)]])).toThrow();
  expect(() => read([[ring(0, 3000000)]])).toThrow();
  expect(
    validRings([
      [
        [0, 0],
        [1000, 1000],
        [1000, 0],
        [0, 1000],
      ],
    ]),
  ).toBe(false);
});
