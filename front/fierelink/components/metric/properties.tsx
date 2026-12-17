import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, RotateCw, Trash2 } from "lucide-react";
import { degrees, perimeter, surface, validRings, type Stand, type Point, type Area } from "./geometry";
import type { Messages } from "./messages";

type Basic = { t: Messages; fmt: (x: number) => string };
export function Numeric({
  value,
  label,
  change,
  low = -2000,
  high = 2000,
}: {
  value: number;
  label: string;
  change: (n: number) => void;
  low?: number;
  high?: number;
}) {
  const [text, set] = useState<string | null>(null);
  const invalid = text !== null && !isValid(text);
  function isValid(s: string) {
    const n = Number(s.replace(",", "."));
    return /^-?(?:\d+(?:[.,]\d{0,2})?|[.,]\d{1,2})$/.test(s) && n >= low && n <= high;
  }
  return (
    <label>
      {label}
      <input
        type="text"
        inputMode="decimal"
        aria-invalid={invalid}
        value={text ?? value.toFixed(2).replace(".", ",")}
        onChange={(e) => {
          const s = e.target.value;
          set(s);
          if (isValid(s)) change(Number(s.replace(",", ".")));
        }}
        onBlur={() => set(null)}
        onFocus={(e) => e.target.select()}
      />
      {invalid && (
        <small>
          {low} … {high} · 0,01
        </small>
      )}
    </label>
  );
}
export function BoothForm({
  item,
  onChange,
  t,
  fmt,
  place,
}: { item: Stand; onChange: (s: Stand) => void; place?: () => void } & Basic) {
  return (
    <>
      <label>
        {t.number}
        <input
          value={item.name}
          maxLength={80}
          onChange={(e) => onChange({ ...item, name: e.target.value })}
        />
      </label>
      <div className="pairs">
        {(
          [
            ["width", t.w],
            ["depth", t.d],
            ["height", t.h],
          ] as const
        ).map(([field, label]) => (
          <Numeric
            key={field}
            label={label}
            value={item[field] / 1000}
            low={0.01}
            high={500}
            change={(n) => onChange({ ...item, [field]: Math.round(n * 1000) })}
          />
        ))}
        <Numeric
          label={t.angle}
          value={item.angle / 100}
          low={-360}
          high={360}
          change={(n) => onChange({ ...item, angle: degrees(Math.round(n * 100)) })}
        />
        {!place && (
          <>
            <Numeric
              label={t.east}
              value={item.x / 1000}
              change={(n) => onChange({ ...item, x: Math.round(n * 1000) })}
            />
            <Numeric
              label={t.north}
              value={item.y / 1000}
              change={(n) => onChange({ ...item, y: Math.round(n * 1000) })}
            />
          </>
        )}
      </div>
      <div className="surface">
        {t.area}
        <strong>{fmt((item.width * item.depth) / 1e6)} m²</strong>
      </div>
      <button onClick={() => onChange({ ...item, angle: degrees(item.angle + 9000) })}>
        <RotateCw /> +90°
      </button>
      {place && (
        <button className="strong" disabled={!item.name.trim()} onClick={place}>
          <Check />
          {t.place}
        </button>
      )}
    </>
  );
}
export function AreaForm({
  item,
  onChange,
  t,
  fmt,
  error,
}: { item: Area; onChange: (s: Area) => void; error: (s: string) => void } & Basic) {
  const [k, ring] = useState(0),
    [i, index] = useState(0);
  const points = item.rings[k],
    pt = points[i],
    next = points[(i + 1) % points.length];
  function replace(r: Point[], newIndex: number) {
    const rings = item.rings.map((old, j) => (j === k ? r : old));
    if (!validRings(rings)) {
      error(t.bad);
      return;
    }
    onChange({ ...item, rings });
    index(newIndex);
  }
  return (
    <>
      <label>
        {t.name}
        <input
          value={item.name}
          maxLength={80}
          onChange={(e) => onChange({ ...item, name: e.target.value })}
        />
      </label>
      <div className="surface">
        {t.area}
        <strong>{fmt(surface(item.rings))} m²</strong>
      </div>
      <p>
        {t.outline} · {fmt(perimeter(item.rings[0]))} m
      </p>
      {item.rings.length > 1 && (
        <div className="controls">
          {item.rings.map((_, j) => (
            <button
              key={j}
              aria-pressed={k === j}
              onClick={() => {
                ring(j);
                index(0);
              }}
            >
              {j ? t.hole + " " + j : t.outer}
            </button>
          ))}
        </div>
      )}
      <div className="vertex">
        <button aria-label={t.prev} onClick={() => index((i + points.length - 1) % points.length)}>
          <ChevronLeft />
        </button>
        <b>
          {t.point} {i + 1}/{points.length}
        </b>
        <button aria-label={t.next} onClick={() => index((i + 1) % points.length)}>
          <ChevronRight />
        </button>
      </div>
      <form
        key={k + "-" + i + "-" + pt}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const read = (name: string) => Math.round(Number(String(data.get(name)).replace(",", ".")) * 1000);
          const updated = points.slice();
          updated[i] = [read("x"), read("y")];
          replace(updated, i);
        }}
      >
        <div className="pairs">
          {[t.east, t.north].map((name, j) => (
            <label key={name}>
              {name}
              <input
                name={j ? "y" : "x"}
                required
                inputMode="decimal"
                defaultValue={String(pt[j] / 1000).replace(".", ",")}
                pattern="-?[0-9]+([.,][0-9]{1,3})?"
              />
            </label>
          ))}
        </div>
        <button type="submit">
          <Check />
          {t.apply}
        </button>
      </form>
      <button
        onClick={() => {
          const r = points.slice();
          r.splice(i + 1, 0, [Math.round((pt[0] + next[0]) / 2), Math.round((pt[1] + next[1]) / 2)]);
          replace(r, i + 1);
        }}
      >
        {t.addPoint}
      </button>
      <button
        disabled={points.length === 3}
        onClick={() =>
          replace(
            points.filter((_, j) => j !== i),
            0,
          )
        }
      >
        {t.delPoint}
      </button>
    </>
  );
}
export function Remove({ t, remove }: { t: Messages; remove: () => void }) {
  const [sure, ask] = useState(false);
  return sure ? (
    <fieldset>
      <legend>{t.confirm}</legend>
      <button onClick={() => ask(false)}>{t.keep}</button>
      <button className="danger" onClick={remove}>
        {t.remove}
      </button>
    </fieldset>
  ) : (
    <button className="danger" onClick={() => ask(true)}>
      <Trash2 />
      {t.remove}
    </button>
  );
}
