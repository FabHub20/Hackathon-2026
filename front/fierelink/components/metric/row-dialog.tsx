import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CopyPlus } from "lucide-react";
import { numbering, planRow } from "./row";
import type { Stand } from "./geometry";
import type { Messages } from "./messages";
import "./row.css";

type Props = {
  source: Stand;
  existing: Stand[];
  t: Messages;
  fmt: (value: number) => string;
  create: (copies: Stand[]) => void;
};

export function RowAction(props: Props) {
  const [open, setOpen] = useState(false);
  const { t, existing } = props;
  if (existing.length >= 1000) return <p>{t.rowFull}</p>;
  return (
    <>
      <button aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <CopyPlus />
        {t.row}
      </button>
      {open && <RowDialog {...props} close={() => setOpen(false)} />}
    </>
  );
}

function RowDialog({ source, existing, t, fmt, create, close }: Props & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const max = 1001 - existing.length;
  const [input, set] = useState(() => ({
    ...numbering(source.name),
    count: String(Math.min(5, max)),
    spacing: "50",
    side: 1 as 1 | -1,
  }));
  const row = planRow(source, existing, input);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector("input")?.select();
    return () => el.close();
  }, []);
  const field = (key: "count" | "spacing" | "prefix" | "start", label: string) => (
    <label>
      {label}
      <input
        value={input[key]}
        maxLength={80}
        inputMode={key === "prefix" ? "text" : key === "spacing" ? "decimal" : "numeric"}
        onChange={(e) => set({ ...input, [key]: e.target.value })}
      />
    </label>
  );
  return (
    <dialog
      className="row-dialog"
      aria-labelledby="row-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if ("copies" in row) {
            create(row.copies.map((copy) => ({ ...copy, id: crypto.randomUUID() })));
            close();
          }
        }}
      >
        <div>
          <h2 id="row-title">{t.row}</h2>
          <p>
            <b>{source.name}</b> · {fmt(source.width / 1000)} × {fmt(source.depth / 1000)} m ·{" "}
            {fmt(source.angle / 100)}°
          </p>
        </div>
        <div className="pairs">
          {field("count", t.rowCount)}
          {field("spacing", t.rowGap)}
        </div>
        <p>{t.rowIncludes}</p>
        <div role="group" aria-label={t.rowDirection} className="pairs">
          <button type="button" aria-pressed={input.side === -1} onClick={() => set({ ...input, side: -1 })}>
            <ArrowLeft style={{ transform: `rotate(${source.angle / 100}deg)` }} />
            {t.rowLeft}
          </button>
          <button type="button" aria-pressed={input.side === 1} onClick={() => set({ ...input, side: 1 })}>
            {t.rowRight}
            <ArrowRight style={{ transform: `rotate(${source.angle / 100}deg)` }} />
          </button>
        </div>
        <div className="row-preview" aria-live="polite">
          {"error" in row ? (
            <p role="alert">
              {t[row.error]}
              {row.error === "rowCountError" ? " " + max + "." : ""}
            </p>
          ) : (
            <>
              <div>
                <span>{t.rowLength}</span>
                <strong>{fmt(row.length / 1000)} m</strong>
              </div>
              <svg aria-hidden="true" viewBox={`0 0 ${row.length} 1`} preserveAspectRatio="none">
                {[source, ...row.copies].map((s, i) => (
                  <rect
                    key={s.id}
                    x={(input.side === 1 ? i : row.copies.length - i) * (source.width + row.gap)}
                    width={source.width}
                    height="1"
                    fill={i ? "#5a3378" : "#d5b57b"}
                    stroke={row.copies.length < 125 ? "white" : "none"}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
              <div>
                <span>
                  {t.rowCopies} · {row.copies.length}
                </span>
                <b>
                  {row.copies[0].name}
                  {row.copies.length > 1 && " … " + row.copies.at(-1)!.name}
                </b>
              </div>
            </>
          )}
        </div>
        <details>
          <summary>{t.rowNumbers}</summary>
          <div className="pairs">
            {field("prefix", t.rowPrefix)}
            {field("start", t.rowStart)}
          </div>
          <p>{t.rowSkip}</p>
        </details>
        <div className="row-actions">
          <button type="button" onClick={close}>
            {t.cancel}
          </button>
          <button type="submit" className="strong" disabled={"error" in row}>
            {t.row}
          </button>
        </div>
      </form>
    </dialog>
  );
}
