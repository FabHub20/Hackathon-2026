"use client";

import { useMemo, useState } from "react";

import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

type ProgramEvent = Schemas["PublicProgramEvent"];

type CardTheme = {
  card: string;
  tag: string;
};

const THEMES: readonly CardTheme[] = [
  { card: "bg-[#5A3378] text-white", tag: "bg-[#D5B57B] text-black" },
  { card: "bg-[#B4532A] text-white", tag: "bg-white text-[#8E3B17]" },
  { card: "bg-[#2F6B4F] text-white", tag: "bg-white text-[#1F4F39]" },
  { card: "bg-[#D5B57B] text-black", tag: "bg-[#5A3378] text-white" },
];

const CATEGORY_THEME_INDEX: Record<Schemas["ProgramCategory"], number> = {
  ceremony: 0,
  demo: 1,
  kids: 2,
  concert: 3,
  meal: 1,
  other: 0,
};

const intlLocale: Record<Locale, string> = {
  fr: "fr-FR",
  it: "it-IT",
  co: "fr-FR",
  en: "en-GB",
};

function formatDayTab(iso: string, locale: Locale): string {
  const date = new Date(iso);
  const raw = new Intl.DateTimeFormat(intlLocale[locale], {
    weekday: "long",
    day: "numeric",
    timeZone: "Europe/Paris",
  }).format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatShortTime(iso: string, locale: Locale): string {
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat(intlLocale[locale], {
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
    timeZone: "Europe/Paris",
  }).formatToParts(date);
  const h = parts.find((p) => p.type === "hour")?.value ?? "";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  if (locale === "it" || locale === "en") return `${Number(h)}:${m}`;
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

/**
 * Interactive « Au programme » section matching the FiereLink mockup:
 * pill day switcher + 4-color festival cards with large Bricolage time & lift hover.
 */
export function FairProgram({
  events,
  locale,
  dict,
}: {
  events: ProgramEvent[];
  locale: Locale;
  dict: Dictionary;
}) {
  const days = useMemo(() => {
    const grouped = new Map<string, { key: string; label: string; items: ProgramEvent[] }>();
    const sorted = [...events].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    for (const event of sorted) {
      const key = event.starts_at.slice(0, 10);
      const existing = grouped.get(key);
      if (existing) {
        existing.items.push(event);
      } else {
        grouped.set(key, { key, label: formatDayTab(event.starts_at, locale), items: [event] });
      }
    }
    return [...grouped.values()];
  }, [events, locale]);

  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => days[0]?.key ?? "");
  const activeDay = days.find((d) => d.key === selectedDayKey) ?? days[0];

  return (
    <section id="programme" aria-labelledby="prog" className="mt-[72px] flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2
          id="prog"
          className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
        >
          {dict.fair.programTitle}
        </h2>

        {days.length > 1 && (
          <div
            role="group"
            aria-label={dict.fair.chooseDay}
            className="flex flex-wrap gap-1.5 rounded-[12px] bg-tabs-bg p-1"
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
                      ? "min-h-[44px] cursor-pointer rounded-[9px] border-0 bg-bg-main px-[18px] font-bold text-primary shadow-[0_1px_4px_rgba(0,0,0,0.12)]"
                      : "min-h-[44px] cursor-pointer rounded-[9px] border-0 bg-transparent px-[18px] font-bold text-text-body hover:text-primary"
                  }
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!activeDay || activeDay.items.length === 0 ? (
        <p className="rounded-[22px] bg-bg-main p-6 text-lg shadow-[0_8px_24px_rgba(60,30,10,0.08)]">
          {dict.fair.noProgram}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {activeDay.items.map((event, idx) => {
            const themeIndex =
              activeDay.items.length >= 4
                ? idx % 4
                : (CATEGORY_THEME_INDEX[event.category] ?? idx % 4);
            const theme = THEMES[themeIndex];
            return (
              <article
                key={event.id}
                className={`lift rise flex min-h-[220px] flex-col gap-[10px] rounded-[22px] p-[22px] ${theme.card}`}
                style={{ animationDelay: `${idx * 0.06}s` }}
              >
                <div className="disp text-[30px] font-extrabold leading-none">
                  {formatShortTime(event.starts_at, locale)}
                </div>
                <h3 className="m-0 text-[21px] font-bold leading-[1.25]">
                  {localized(event.title, locale)}
                </h3>
                {event.description && (
                  <p className="m-0 flex-1 text-[16px] leading-snug opacity-95">
                    {localized(event.description, locale)}
                  </p>
                )}
                {!event.description && <div className="flex-1" />}
                <span
                  className={`self-start rounded-full px-3 py-[3px] text-[14px] font-bold ${theme.tag}`}
                >
                  {dict.enums.programCategory[event.category]}
                </span>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
