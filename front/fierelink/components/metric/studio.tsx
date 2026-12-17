"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TerrainSummary, ImportPreview, Toolbar, Status } from "./controls";
import { MapPinned, Pentagon, Upload, X } from "lucide-react";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { messages } from "./messages";
import { BoothForm, AreaForm, Remove } from "./properties";
import { Workbench } from "./workbench";
import {
  corners,
  defaults,
  draftError,
  surface,
  legacy,
  length,
  projection,
  readGeoJSON,
  snap,
  stats,
  validPoint,
  validRings,
  type Snapshot,
  type Area,
  type Stand,
  type Point,
  type Tool,
  type Reference,
  type Draft,
} from "./geometry";
import { fit, initialCamera, type Camera } from "./view";
import { RowAction } from "./row-dialog";
import { saveMetric } from "./save";
import "./studio.css";
import "./responsive.css";

type StudioProps = {
  initial: Snapshot;
  site: Schemas["SiteRead"];
  locale: Locale;
  back: string;
  references: Reference[];
};
export function Studio({ initial, site, locale, back, references }: StudioProps) {
  const t = messages(locale),
    router = useRouter();
  const [doc, write] = useState(initial.document),
    [saved, setSaved] = useState(initial);
  const [camera, setCamera] = useState<Camera>(initialCamera);
  const [selected, select] = useState(""),
    [tool, choose] = useState<Tool>("select");
  const [points, trace] = useState<Point[]>([]),
    [template, configure] = useState(defaults);
  const [pending, stage] = useState<Area[]>([]);
  const [notice, error] = useState(""),
    [busy, setBusy] = useState(false);
  const [panel, show] = useState(true),
    [leave, ask] = useState(false),
    [refs, toggleRefs] = useState(true);
  const [problem, issue] = useState("");
  const modal = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  const dims = useRef([0, 0]),
    start = useRef(true);
  const dirty = doc !== saved.document,
    unfinished = points.length > 0 && tool !== "ruler";
  const warn = dirty || unfinished || pending.length > 0;
  const proj = useMemo(() => projection(initial.document), [initial]);
  const legacyItems = useMemo(
    () =>
      references
        .map((r) => ({ ...r, points: legacy(r, proj) }))
        .map((r) => ({ ...r, points: r.points.every(validPoint) ? r.points : [] })),
    [references, proj],
  );
  const current = [...doc.areas, ...doc.stands].find((el) => el.id === selected);
  const totals = useMemo(() => stats(doc.areas), [doc.areas]);
  const fmt = (n: number) =>
    n.toLocaleString(locale === "en" ? "en-US" : "fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const draw = tool === "boundary" || tool === "excluded" || tool === "sector";

  function fitAll(d = doc) {
    const [w, h] = dims.current;
    setCamera(fit([...d.areas.flatMap((a) => a.rings.flat()), ...d.stands.flatMap(corners)], w, h, d.lat));
  }
  const frame = useCallback(
    (w: number, h: number) => {
      dims.current = [w, h];
      if (!start.current || !w || !h) return;
      start.current = false;
      const d = initial.document;
      setCamera(fit([...d.areas.flatMap((a) => a.rings.flat()), ...d.stands.flatMap(corners)], w, h, d.lat));
    },
    [initial],
  );
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (!warn) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [warn]);
  function exit() {
    if (warn) ask(true);
    else router.replace(back);
  }
  function update(next: Draft) {
    const issue = draftError(next);
    if (issue) {
      error(t[issue]);
      return false;
    }
    error("");
    write(next);
    return true;
  }
  function reset(id = "") {
    trace([]);
    select(id);
    choose("select");
    stage([]);
    error("");
  }
  function change(mode: Tool) {
    if (unfinished || pending.length) {
      error(t.invalidEdit);
      return;
    }
    reset();
    choose(mode);
    show(true);
    if (mode === "stand") {
      let n = 1;
      while (doc.stands.some((s) => s.name === "A" + String(n).padStart(2, "0"))) n++;
      configure({ ...template, name: "A" + String(n).padStart(2, "0") });
    }
  }
  function edit(id: string) {
    if (unfinished || pending.length) {
      error(t.invalidEdit);
      return;
    }
    reset(id);
    show(true);
    const s = doc.stands.find((b) => b.id === id);
    if (s) setCamera(fit(corners(s), ...(dims.current as [number, number]), doc.lat));
    const a = doc.areas.find((a) => a.id === id);
    if (a) setCamera(fit(a.rings.flat(), ...(dims.current as [number, number]), doc.lat));
  }
  function click(p: Point, close = false, dimensions?: Pick<Stand, "width" | "depth">) {
    if (pending.length) return;
    const q: Point = [snap(p[0]), snap(p[1])];
    if (!validPoint(q)) {
      error(t.bad);
      return;
    }
    error("");
    if (tool === "select") {
      select("");
      return;
    }
    if (tool === "ruler") {
      trace(points.length === 2 ? [q] : [...points, q]);
      return;
    }
    if (tool === "stand") {
      if (!template.name.trim()) {
        error(t.numeric);
        return;
      }
      const s = { ...template, ...dimensions, id: crypto.randomUUID(), x: q[0], y: q[1] };
      if (update({ ...doc, stands: [...doc.stands, s] })) {
        reset(s.id);
        setCamera(fit(corners(s), ...(dims.current as [number, number]), doc.lat));
        show(true);
      }
      return;
    }
    if (!close) {
      if (!points.length || length(points.at(-1)!, q) > 0) trace([...points, q]);
      return;
    }
    if (!validRings([points])) {
      error(t.bad);
      return;
    }
    const a: Area = {
      id: crypto.randomUUID(),
      kind: tool,
      name: t[tool] + " " + (doc.areas.filter((x) => x.kind === tool).length + 1),
      rings: [points],
    };
    if (update({ ...doc, areas: [...doc.areas, a] })) reset(a.id);
  }
  async function save() {
    if (unfinished || pending.length) {
      error(t.invalidEdit);
      return;
    }
    if ([...doc.areas, ...doc.stands].some((s) => !s.name.trim())) {
      error(t.numeric);
      return;
    }
    setBusy(true);
    issue("");
    error("");
    try {
      const result = await saveMetric(site.id, { document: doc, revision: saved.revision });
      if (result.revision) setSaved({ document: doc, revision: result.revision });
      else issue(result.status === 409 ? t.conflict : result.status === 401 ? t.session : t.failed);
    } catch {
      issue(t.failed);
    } finally {
      setBusy(false);
    }
  }
  async function load(f: File) {
    try {
      if (f.size > 1000000) throw Error();
      const a = readGeoJSON(await f.text(), proj, t.boundary);
      reset();
      stage(a);
      fitAll({ ...doc, areas: a, stands: [] });
      show(true);
    } catch {
      error(t.badFile);
    }
  }
  const msg =
    tool === "stand"
      ? t.placeHelp
      : tool === "ruler"
        ? t.rulerHelp
        : draw
          ? t.drawHelp
          : current?.kind === "stand"
            ? t.selectStand
            : current
              ? t.selectArea
              : !totals.gross
                ? t.first
                : t.selectHelp;
  const list = [...doc.areas, ...doc.stands];
  return (
    <dialog
      className="metric"
      ref={modal}
      aria-label={t.title}
      onCancel={(e) => {
        e.preventDefault();
        if (leave) ask(false);
        else if (tool !== "select" || pending.length) reset();
        else exit();
      }}
    >
      <div className="studio" inert={leave}>
        <Toolbar
          {...{
            t,
            exit,
            site: site.name,
            busy,
            save,
            panel,
            show,
            tool,
            change,
            disabled: !dirty || unfinished || !!pending.length,
            terrain: !!totals.gross,
          }}
        />
        <div className="workspace">
          {panel && (
            <aside>
              <div className="head">
                <h2>{current ? t[current.kind] : tool === "select" ? t.terrain : t[tool]}</h2>
                <button aria-label={t.panel} onClick={() => show(false)}>
                  <X />
                </button>
              </div>
              {current ? (
                <div key={current.id} className="stack">
                  {current.kind === "stand" ? (
                    <>
                      <RowAction
                        source={current}
                        existing={doc.stands}
                        t={t}
                        fmt={fmt}
                        create={(copies) => {
                          if (update({ ...doc, stands: [...doc.stands, ...copies] })) {
                            reset();
                            fitAll({ ...doc, areas: [], stands: [current, ...copies] });
                          }
                        }}
                      />
                      <BoothForm
                        item={current}
                        t={t}
                        fmt={fmt}
                        onChange={(s) =>
                          update({ ...doc, stands: doc.stands.map((b) => (b.id === s.id ? s : b)) })
                        }
                      />
                    </>
                  ) : (
                    <AreaForm
                      item={current}
                      t={t}
                      fmt={fmt}
                      error={error}
                      onChange={(a) =>
                        update({ ...doc, areas: doc.areas.map((b) => (b.id === a.id ? a : b)) })
                      }
                    />
                  )}
                  <Remove
                    t={t}
                    remove={() => {
                      update({
                        ...doc,
                        areas: doc.areas.filter((a) => a.id !== selected),
                        stands: doc.stands.filter((a) => a.id !== selected),
                      });
                      reset();
                    }}
                  />
                  <button onClick={() => reset()}>{t.back}</button>
                </div>
              ) : tool === "stand" ? (
                <div className="stack">
                  <BoothForm
                    t={t}
                    fmt={fmt}
                    item={template}
                    onChange={configure}
                    place={() => click(camera.center)}
                  />
                </div>
              ) : (
                <div className="stack">
                  {pending.length > 0 ? (
                    <ImportPreview
                      t={t}
                      summary={pending.length + " · " + fmt(stats(pending).gross) + " m²"}
                      apply={() => {
                        if (update({ ...doc, areas: [...doc.areas, ...pending] })) reset();
                      }}
                      cancel={() => {
                        reset();
                        fitAll();
                      }}
                    />
                  ) : (
                    <>
                      <TerrainSummary {...{ t, fmt, totals }} />
                      {!totals.gross && !draw && (
                        <button className="strong" onClick={() => change("boundary")}>
                          <Pentagon />
                          {t.boundary}
                        </button>
                      )}
                      {!unfinished && tool !== "ruler" && (
                        <button onClick={() => file.current?.click()}>
                          <Upload />
                          {t.import}
                        </button>
                      )}
                      {tool === "ruler" && points.length === 2 && (
                        <div className="surface">
                          {t.distance}
                          <b>{fmt(length(points[0], points[1]) / 1000)} m</b>
                        </div>
                      )}
                    </>
                  )}
                  <h3>
                    {t.objects} · {list.length}
                  </h3>
                  {list.map((item) => (
                    <button className="listing" key={item.id} onClick={() => edit(item.id)}>
                      <i className={item.kind} />
                      <span>{item.name}</span>
                      <small>
                        {fmt(item.kind === "stand" ? (item.width * item.depth) / 1e6 : surface(item.rings))}{" "}
                        m²
                      </small>
                    </button>
                  ))}
                  {!!references.length && (
                    <>
                      <button aria-pressed={refs} onClick={() => toggleRefs(!refs)}>
                        {t.existing} · {references.length}
                      </button>
                      <small>{t.legacy}</small>
                      {legacyItems.map((r) => (
                        <button
                          className="listing"
                          disabled={!r.points.length}
                          key={r.id}
                          onClick={() => setCamera(fit(r.points, dims.current[0], dims.current[1], doc.lat))}
                        >
                          {r.name} {r.width ? r.width + " m" : ""} {!r.points.length ? t.missing : ""}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
              <small className="origin">
                <MapPinned />
                {t.origin} · {doc.lat}, {doc.lon}
              </small>
              {(Number(site.latitude) !== doc.lat || Number(site.longitude) !== doc.lon) && (
                <small>{t.siteChanged}</small>
              )}
            </aside>
          )}
          <Workbench
            doc={pending.length ? { ...doc, areas: [...doc.areas, ...pending] } : doc}
            update={update}
            select={(id) => {
              select(id);
              show(true);
            }}
            selected={selected}
            tool={pending.length ? "boundary" : tool}
            points={points}
            click={click}
            cancel={() => reset()}
            camera={camera}
            setCamera={setCamera}
            frame={frame}
            proj={proj}
            fitAll={() => fitAll()}
            source={refs ? legacyItems : []}
            template={template}
            t={t}
            fmt={fmt}
            error={error}
          />
        </div>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json,.geojson"
          aria-label="GeoJSON"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = "";
          }}
        />
        <Status
          {...{
            t,
            notice,
            problem,
            doc,
            issue,
            error,
            msg: pending.length ? t.preview : msg,
            draw,
            tool,
            points,
            trace,
            finish: () => click(camera.center, true),
            reset,
            busy,
            warn,
            revision: saved.revision,
          }}
        />
      </div>
      {leave && (
        <div className="leave">
          <section role="alertdialog" aria-label={t.leave}>
            <h2>{t.leave}</h2>
            <button autoFocus className="strong" onClick={() => ask(false)}>
              {t.resume}
            </button>
            <button onClick={() => router.replace(back)}>{t.leaveYes}</button>
          </section>
        </div>
      )}
    </dialog>
  );
}
