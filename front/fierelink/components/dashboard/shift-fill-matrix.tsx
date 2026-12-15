"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import { intlLocales } from "@/lib/i18n/config";
import { localized } from "@/lib/i18n/format";

type ShiftPlan = Schemas["ShiftPlan"];

function dayLabel(iso: string, locale: Locale): string {
  const raw = new Intl.DateTimeFormat(intlLocales[locale], {
    weekday: "long",
    day: "numeric",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function shortHour(iso: string, locale: Locale): string {
  const parts = new Intl.DateTimeFormat(intlLocales[locale], {
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
    timeZone: "Europe/Paris",
  }).formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  if (locale === "en" || locale === "it") return `${h}:${m}`;
  return m === "00" ? `${h}h` : `${h}h${m}`;
}

function slotKey(shift: ShiftPlan, locale: Locale): string {
  return `${shortHour(shift.starts_at, locale)} – ${shortHour(shift.ends_at, locale)}`;
}

function postLabel(shift: ShiftPlan, locale: Locale): string {
  if (shift.zone_name) return localized(shift.zone_name, locale);
  return localized(shift.title, locale);
}

/**
 * Interactive « Remplissage des créneaux » grid matching the FiereLink dashboard mockup:
 * Day tabs + Poste × Time-slot clickable cells (Complet green / Manque amber / Personne dashed red).
 */
export function ShiftFillMatrix({
  fairId,
  shifts,
  locale,
}: {
  fairId: string;
  shifts: ShiftPlan[];
  locale: Locale;
}) {
  const base = `/${locale}/dashboard/fairs/${fairId}`;

  const days = useMemo(() => {
    const map = new Map<string, { key: string; label: string; shifts: ShiftPlan[] }>();
    const sorted = [...shifts].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    for (const shift of sorted) {
      const key = shift.starts_at.slice(0, 10);
      const existing = map.get(key);
      if (existing) {
        existing.shifts.push(shift);
      } else {
        map.set(key, { key, label: dayLabel(shift.starts_at, locale), shifts: [shift] });
      }
    }
    return [...map.values()];
  }, [shifts, locale]);

  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => days[0]?.key ?? "");
  const activeDay = days.find((d) => d.key === selectedDayKey) ?? days[0];

  const { slots, rows } = useMemo(() => {
    if (!activeDay) return { slots: [] as string[], rows: [] as { post: string; cells: Record<string, ShiftPlan | undefined> }[] };
    const slotList: string[] = [];
    const byPost = new Map<string, Record<string, ShiftPlan | undefined>>();

    for (const shift of activeDay.shifts) {
      const slot = slotKey(shift, locale);
      if (!slotList.includes(slot)) slotList.push(slot);
      const post = postLabel(shift, locale);
      const row = byPost.get(post) ?? {};
      if (!row[slot]) row[slot] = shift;
      byPost.set(post, row);
    }

    return {
      slots: slotList.slice(0, 6),
      rows: [...byPost.entries()].map(([post, cells]) => ({ post, cells })),
    };
  }, [activeDay, locale]);

  const copy =
    locale === "en"
      ? {
          title: "Shift coverage",
          subtitle: "Click any shift to inspect or assign volunteers.",
          post: "Station",
          full: "Full",
          missing: (n: number) => `Need ${n}`,
          nobody: "Nobody",
          none: "None",
          legendMissing: "Needs people",
          empty: "No volunteer shifts scheduled yet.",
          addShift: "+ Add a shift",
          suggest: "Suggest shifts",
        }
      : locale === "it"
        ? {
            title: "Copertura dei turni",
            subtitle: "Clicca su un turno per vedere o aggiungere volontari.",
            post: "Postazione",
            full: "Completo",
            missing: (n: number) => `Manca ${n}`,
            nobody: "Nessuno",
            none: "Nessun turno",
            legendMissing: "Manca personale",
            empty: "Nessun turno pianificato al momento.",
            addShift: "+ Aggiungi un turno",
            suggest: "Suggerisci turni",
          }
        : {
            title: "Remplissage des créneaux",
            subtitle: "Cliquez sur un créneau pour voir et ajouter des bénévoles.",
            post: "Poste",
            full: "Complet",
            missing: (n: number) => `Manque ${n}`,
            nobody: "Personne",
            none: "Aucun",
            legendMissing: "Il manque du monde",
            empty: "Aucun créneau bénévole n'est encore créé pour cette foire.",
            addShift: "+ Ajouter un créneau",
            suggest: "Proposer des créneaux",
          };

  return (
    <section
      aria-labelledby="shift-matrix-title"
      className="rounded-[22px] border border-track bg-bg-main p-6 shadow-[0_6px_20px_rgba(60,30,10,0.06)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="shift-matrix-title" className="disp m-0 text-2xl font-extrabold text-text-dark">
            {copy.title}
          </h2>
          <p className="mt-1 text-base text-text-body">{copy.subtitle}</p>
        </div>

        {days.length > 1 && (
          <div
            role="group"
            aria-label={copy.title}
            className="inline-flex flex-wrap gap-1 rounded-[12px] bg-violet-soft p-1"
          >
            {days.map((day) => {
              const active = day.key === activeDay?.key;
              return (
                <button
                  key={day.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedDayKey(day.key)}
                  className={
                    active
                      ? "min-h-[40px] cursor-pointer rounded-[9px] bg-bg-main px-4 text-sm font-bold text-primary shadow-[0_1px_4px_rgba(0,0,0,0.1)]"
                      : "min-h-[40px] cursor-pointer rounded-[9px] bg-transparent px-4 text-sm font-bold text-text-body hover:text-primary"
                  }
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="mt-5 rounded-[16px] border border-dashed border-track bg-bg-surface p-6">
          <p className="text-base font-semibold text-text-body">{copy.empty}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href={`${base}/shifts/new`}
              className="btn-or inline-flex min-h-[46px] items-center rounded-[12px] bg-secondary px-5 text-base font-bold text-text-dark no-underline"
            >
              {copy.addShift}
            </Link>
            <Link
              href={`${base}/shifts/suggestions`}
              className="inline-flex min-h-[46px] items-center rounded-[12px] border border-primary/30 bg-bg-main px-5 text-base font-bold text-primary no-underline hover:bg-violet-soft"
            >
              {copy.suggest}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-5 overflow-x-auto pb-2">
            <div className="min-w-[680px]">
              {/* Column header row */}
              <div
                className="grid items-center gap-3 pb-3 text-sm font-bold text-text-body"
                style={{ gridTemplateColumns: `160px repeat(${slots.length}, minmax(135px, 1fr))` }}
              >
                <div>{copy.post}</div>
                {slots.map((slot) => (
                  <div key={slot}>{slot}</div>
                ))}
              </div>

              {/* Station rows */}
              <div className="space-y-3">
                {rows.map((row) => (
                  <div
                    key={row.post}
                    className="grid items-center gap-3"
                    style={{
                      gridTemplateColumns: `160px repeat(${slots.length}, minmax(135px, 1fr))`,
                    }}
                  >
                    <div className="truncate pr-2 text-base font-bold text-text-dark">
                      {row.post}
                    </div>
                    {slots.map((slot) => {
                      const shift = row.cells[slot];
                      if (!shift) {
                        return (
                          <div
                            key={slot}
                            className="flex min-h-[76px] flex-col justify-between rounded-[14px] border border-[#ECE7DF] bg-[#F7F5F2] p-3 text-text-body/70"
                          >
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-bold">—</span>
                              <span>{copy.none}</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#E5E0D8]" />
                          </div>
                        );
                      }

                      const ratio =
                        shift.required_count > 0
                          ? Math.min(100, Math.round((shift.active_count / shift.required_count) * 100))
                          : 100;
                      const isFull = shift.missing_count === 0;
                      const isEmpty = shift.active_count === 0;

                      const cellStyle = isFull
                        ? "border border-[#CBE5D4] bg-[#EBF6EF] hover:border-[#2F6B4F]"
                        : isEmpty
                          ? "border-2 border-dashed border-[#D35656] bg-[#FFF5F5] hover:border-[#A4161A]"
                          : "border border-[#F2DCB1] bg-[#FEF8EC] hover:border-[#C88A1E]";

                      const statusColor = isFull
                        ? "text-[#2F6B4F]"
                        : isEmpty
                          ? "text-[#A4161A]"
                          : "text-[#9A630E]";

                      const barFill = isFull
                        ? "bg-[#2F6B4F]"
                        : isEmpty
                          ? "bg-[#D35656]"
                          : "bg-[#C88A1E]";

                      return (
                        <Link
                          key={slot}
                          href={`${base}/shifts/${shift.id}`}
                          className={`flex min-h-[76px] flex-col justify-between rounded-[14px] p-3 no-underline transition-transform hover:-translate-y-0.5 ${cellStyle}`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-[var(--font-heading)] text-lg font-extrabold text-text-dark">
                              {shift.active_count} / {shift.required_count}
                            </span>
                            <span className={`text-xs font-bold ${statusColor}`}>
                              {isFull
                                ? copy.full
                                : isEmpty
                                  ? copy.nobody
                                  : copy.missing(shift.missing_count)}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10">
                            <div
                              className={`h-full rounded-full ${barFill}`}
                              style={{ width: `${Math.max(ratio, isEmpty ? 0 : 12)}%` }}
                            />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Exact legend strip from Screenshot 3 */}
          <div className="mt-5 flex flex-wrap items-center gap-5 border-t border-track pt-4 text-sm font-semibold text-text-body">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="size-3.5 rounded-[4px] bg-[#2F6B4F]" />
              <span>{copy.full}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="size-3.5 rounded-[4px] bg-[#C88A1E]" />
              <span>{copy.legendMissing}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3.5 rounded-[4px] border-[1.5px] border-dashed border-[#D35656] bg-[#FFF5F5]"
              />
              <span>{copy.nobody}</span>
            </span>
          </div>
        </>
      )}
    </section>
  );
}
