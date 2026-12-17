import {
  ArrowLeft,
  Check,
  MousePointer2,
  Pentagon,
  Ruler,
  Save,
  Store,
  X,
  Ban,
  Layers,
  PanelLeft,
  Undo2,
} from "lucide-react";
import type { messages } from "./messages";
import type { Point, Draft, Tool } from "./geometry";
type Text = ReturnType<typeof messages>;
const modes = {
  select: MousePointer2,
  boundary: Pentagon,
  excluded: Ban,
  sector: Layers,
  stand: Store,
  ruler: Ruler,
};

export function Toolbar({
  t,
  exit,
  site,
  busy,
  save,
  panel,
  show,
  tool,
  change,
  disabled,
  terrain,
}: {
  t: Text;
  exit: () => void;
  site: string;
  busy: boolean;
  save: () => void;
  panel: boolean;
  show: (value: boolean) => void;
  tool: Tool;
  change: (mode: Tool) => void;
  disabled: boolean;
  terrain: boolean;
}) {
  const tools = Object.keys(modes) as Tool[];
  return (
    <>
      {" "}
      <header>
        <button onClick={exit} aria-label={t.simple} title={t.simple}>
          <ArrowLeft />
        </button>
        <div className="site">
          <strong>{t.title}</strong>
          <span>{site}</span>
        </div>
        <span className="private">{t.draft}</span>
        <button className="strong" disabled={busy || disabled} onClick={save}>
          <Save />
          {busy ? t.busy : t.save}
        </button>
      </header>
      <nav aria-label={t.metric}>
        <button onClick={() => show(!panel)} aria-label={t.panel} aria-pressed={panel} title={t.panel}>
          <PanelLeft />
        </button>
        {tools.map((mode) => {
          const Icon = modes[mode];
          return (
            <button
              key={mode}
              aria-pressed={mode === tool}
              disabled={!terrain && ["excluded", "sector", "stand"].includes(mode)}
              title={!terrain && ["excluded", "sector", "stand"].includes(mode) ? t.terrainOnly : t[mode]}
              onClick={() => change(mode)}
            >
              <Icon />
              {t[mode]}
            </button>
          );
        })}
      </nav>
    </>
  );
}
export function Status({
  t,
  notice,
  problem,
  doc,
  issue,
  error,
  msg,
  draw,
  tool,
  points,
  trace,
  finish,
  reset,
  busy,
  warn,
  revision,
}: {
  t: Text;
  notice: string;
  problem: string;
  doc: Draft;
  issue: (s: string) => void;
  error: (s: string) => void;
  msg: string;
  draw: boolean;
  tool: Tool;
  points: Point[];
  trace: (v: Point[]) => void;
  finish: () => void;
  reset: () => void;
  busy: boolean;
  warn: boolean;
  revision: number;
}) {
  return (
    <>
      {" "}
      {(notice || problem) && (
        <div className="warning" role="alert">
          {problem || notice}
          {problem && (
            <a
              href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(doc))}
              download="plan.json"
            >
              {t.copy}
            </a>
          )}
          <button
            aria-label={t.cancel}
            onClick={() => {
              issue("");
              error("");
            }}
          >
            <X />
          </button>
        </div>
      )}
      <footer>
        <span aria-live="polite">{msg}</span>
        <span id="metric-help" className="sr-only">
          {t.help}
        </span>
        {(draw || tool === "ruler") && (
          <div className="controls">
            {draw && (
              <>
                <button
                  title={t.undo}
                  aria-label={t.undo}
                  disabled={!points.length}
                  onClick={() => {
                    error("");
                    trace(points.slice(0, -1));
                  }}
                >
                  <Undo2 />
                </button>
                <button disabled={points.length < 3} className="strong" onClick={finish}>
                  <Check />
                  {t.finish} ({points.length})
                </button>
              </>
            )}
            <button onClick={() => reset()}>{t.cancel}</button>
          </div>
        )}
        <b aria-live="polite">
          {busy ? t.busy : warn ? t.dirty : revision ? t.saved + " · " + revision : t.draft}
        </b>
      </footer>
    </>
  );
}

export function ImportPreview({
  t,
  summary,
  apply,
  cancel,
}: {
  t: Text;
  summary: string;
  apply: () => void;
  cancel: () => void;
}) {
  return (
    <>
      <b>
        {t.preview} · {summary}
      </b>
      <button className="strong" onClick={apply}>
        {t.add}
      </button>
      <button onClick={cancel}>{t.cancel}</button>
    </>
  );
}

export function TerrainSummary({
  t,
  fmt,
  totals,
}: {
  t: Text;
  fmt: (n: number) => string;
  totals: ReturnType<typeof import("./geometry").stats>;
}) {
  return (
    <div className="summary">
      <small>{t.useful}</small>
      <strong>{fmt(totals.useful)} m²</strong>
      <p>
        {t.total}
        <b>{fmt(totals.gross)} m²</b>
      </p>
      <p>
        {t.outline}
        <b>{fmt(totals.outline)} m</b>
      </p>
      {totals.inner > 0 && (
        <p>
          {t.inner}
          <b>{fmt(totals.inner)} m</b>
        </p>
      )}
    </div>
  );
}
