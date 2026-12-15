"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { type Locale, localeNames, locales } from "@/lib/i18n/config";

function localizedPath(pathname: string, locale: Locale): string {
  const [, , ...rest] = pathname.split("/");
  return `/${[locale, ...rest].join("/")}`;
}

/** Crisp inline SVG flags (works cleanly on Windows Chrome where flag emojis render as text). */
function LocaleFlag({ locale }: { locale: Locale }) {
  if (locale === "fr") {
    return (
      <svg viewBox="0 0 24 16" aria-hidden="true" className="h-4 w-6 shrink-0 rounded-[3px] shadow-xs">
        <rect width="8" height="16" fill="#0055A4" />
        <rect x="8" width="8" height="16" fill="#FFFFFF" />
        <rect x="16" width="8" height="16" fill="#EF4135" />
      </svg>
    );
  }
  if (locale === "it") {
    return (
      <svg viewBox="0 0 24 16" aria-hidden="true" className="h-4 w-6 shrink-0 rounded-[3px] shadow-xs">
        <rect width="8" height="16" fill="#009246" />
        <rect x="8" width="8" height="16" fill="#FFFFFF" />
        <rect x="16" width="8" height="16" fill="#CE2B37" />
      </svg>
    );
  }
  if (locale === "en") {
    return (
      <svg viewBox="0 0 24 16" aria-hidden="true" className="h-4 w-6 shrink-0 rounded-[3px] shadow-xs">
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
        <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="4.6" />
        <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2.6" />
      </svg>
    );
  }
  // Corsica (Testa Mora stylized emblem on crisp white banner)
  return (
    <svg viewBox="0 0 24 16" aria-hidden="true" className="h-4 w-6 shrink-0 rounded-[3px] border border-black/20 shadow-xs">
      <rect width="24" height="16" fill="#FFFFFF" />
      <circle cx="12.2" cy="8.2" r="4.3" fill="#111111" />
      <path d="M9.6 11.4 L14.2 11.4 L14.8 14 L9.8 14 Z" fill="#111111" />
      <path d="M8.1 6.4 Q12.2 5.1 16.3 6.3 L16.1 7.6 Q12.2 6.5 8.1 7.6 Z" fill="#FFFFFF" />
      <path d="M15.8 6.8 L18.2 5.6 L18 7.5 Z" fill="#111111" />
    </svg>
  );
}

function LanguageDropdown({
  label,
  current,
  href,
  tone = "dark",
}: {
  label: string;
  current: Locale;
  href: (locale: Locale) => string;
  tone?: "dark" | "light";
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`${current.toUpperCase()}, ${label} : ${localeNames[current]}`}
        aria-expanded={open}
        className={
          tone === "light"
            ? "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-track bg-bg-surface px-2.5 py-1.5 text-sm font-bold text-text-dark transition-colors hover:bg-violet-soft"
            : "inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-[10px] bg-white/15 px-3 py-2 text-base font-bold text-white transition-colors hover:bg-white/25"
        }
      >
        <LocaleFlag locale={current} />
        <span className="uppercase">{current}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <ul
          aria-label={label}
          className="absolute right-0 top-[calc(100%+8px)] z-[600] min-w-[180px] overflow-hidden rounded-[16px] border border-track bg-bg-main p-1.5 text-text-dark shadow-[0_14px_34px_rgba(40,18,58,0.22)]"
        >
          {locales.map((locale) => {
            const active = locale === current;
            return (
              <li key={locale}>
                <a
                  href={href(locale)}
                  lang={locale}
                  hrefLang={locale}
                  aria-current={active ? "true" : undefined}
                  onClick={() => setOpen(false)}
                  className={
                    active
                      ? "flex min-h-[46px] items-center justify-between gap-3 rounded-[10px] bg-violet-soft px-3 py-2 text-base font-bold text-primary no-underline"
                      : "flex min-h-[46px] items-center justify-between gap-3 rounded-[10px] px-3 py-2 text-base font-bold text-text-dark no-underline hover:bg-bg-surface hover:text-primary"
                  }
                >
                  <span className="inline-flex items-center gap-2.5">
                    <LocaleFlag locale={locale} />
                    <span>{localeNames[locale]}</span>
                  </span>
                  {active && (
                    <span aria-hidden="true" className="text-sm font-extrabold text-primary">
                      ✓
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function LanguageSwitcher({
  label,
  current,
  tone = "dark",
}: {
  label: string;
  current: Locale;
  tone?: "dark" | "light";
}) {
  const pathname = usePathname();
  return (
    <LanguageDropdown
      label={label}
      current={current}
      tone={tone}
      href={(locale) => localizedPath(pathname, locale)}
    />
  );
}

export function LanguageLinks({
  label,
  current,
  tone = "dark",
}: {
  label: string;
  current: Locale;
  tone?: "dark" | "light";
}) {
  return (
    <LanguageDropdown
      label={label}
      current={current}
      tone={tone}
      href={(locale) => `/${locale}`}
    />
  );
}
