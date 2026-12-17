import { rotate, type Stand } from "./geometry";

export function numbering(source: string) {
  const match = source.trim().match(/^(.*?)(\d+)$/u);
  return match
    ? { prefix: match[1], start: (BigInt(match[2]) + BigInt(1)).toString().padStart(match[2].length, "0") }
    : { prefix: source.trim() + "-", start: "02" };
}

type Input = { count: string; spacing: string; side: 1 | -1; prefix: string; start: string };
export type RowResult =
  | { error: "rowCountError" | "rowGapError" | "rowNameError" | "rowLimit" | "rowOccupied" }
  | { copies: Stand[]; length: number; gap: number };
export function planRow(source: Stand, existing: Stand[], input: Input): RowResult {
  const count = Number(input.count);
  if (!/^\d+$/.test(input.count) || count < 2 || count > 1001 - existing.length)
    return { error: "rowCountError" };
  // One decimal centimetre is one millimetre in the stored plan.
  const gap = Math.round(Number(input.spacing.replace(",", ".")) * 10);
  if (!/^\d+(?:[.,]\d)?$/.test(input.spacing) || !Number.isSafeInteger(gap)) return { error: "rowGapError" };
  if (!source.name.trim() || !/^\d{1,80}$/.test(input.start)) return { error: "rowNameError" };
  let next = BigInt(input.start);
  const names = new Set(existing.map((s) => s.name.trim().toLowerCase()));
  const occupied = new Set(existing.map((s) => s.x + "," + s.y));
  const copies: Stand[] = [];
  for (let i = 1; i < count; i++) {
    // Always offset from the original centre so rounding cannot accumulate.
    const [dx, dy] = rotate([input.side * i * (source.width + gap), 0], source.angle);
    const x = source.x + Math.round(dx),
      y = source.y + Math.round(dy);
    if (Math.hypot(x, y) + Math.hypot(source.width, source.depth) / 2 > 2000000) return { error: "rowLimit" };
    if (occupied.has(x + "," + y)) return { error: "rowOccupied" };
    let name: string;
    do {
      name = (input.prefix + (next++).toString().padStart(input.start.length, "0")).trim();
      if (name.length > 80) return { error: "rowNameError" };
    } while (names.has(name.toLowerCase()));
    names.add(name.toLowerCase());
    copies.push({ ...source, id: "preview-" + i, x, y, name });
  }
  return { copies, length: count * source.width + (count - 1) * gap, gap };
}
