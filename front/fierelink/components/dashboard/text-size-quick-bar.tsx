"use client";

import { useEffect, useState } from "react";

type TextScale = "normal" | "large" | "xlarge";

const STORAGE_KEY = "fierelink:a11y:v1";

const SCALE_FONT_SIZE: Record<TextScale, string> = {
  normal: "112.5%",
  large: "135%",
  xlarge: "157.5%",
};

function readScale(): TextScale {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return "normal";
    const parsed = JSON.parse(raw) as { scale?: string };
    return parsed.scale === "large" || parsed.scale === "xlarge" ? parsed.scale : "normal";
  } catch {
    return "normal";
  }
}

function applyScale(next: TextScale) {
  document.documentElement.style.fontSize = SCALE_FONT_SIZE[next];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const current = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, scale: next }));
    window.dispatchEvent(new Event("fierelink:a11y-change"));
  } catch {
    // Ignore private browsing storage errors.
  }
}

/** Quick « Texte [ A | A+ | A++ ] » pill in the dashboard top bar, remembered between visits. */
export function TextSizeQuickBar({ label }: { label: string }) {
  const [scale, setScale] = useState<TextScale>("normal");

  useEffect(() => {
    const sync = () => {
      const next = readScale();
      document.documentElement.style.fontSize = SCALE_FONT_SIZE[next];
      setScale((prev) => (prev === next ? prev : next));
    };
    const id = window.requestAnimationFrame(sync);
    window.addEventListener("fierelink:a11y-change", sync);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("fierelink:a11y-change", sync);
    };
  }, []);

  function pick(next: TextScale) {
    setScale(next);
    applyScale(next);
  }

  const options: readonly { value: TextScale; text: string }[] = [
    { value: "normal", text: "A" },
    { value: "large", text: "A+" },
    { value: "xlarge", text: "A++" },
  ];

  return (
    <div
      role="group"
      aria-label={label}
      className="hidden items-center gap-1 rounded-[12px] border border-track bg-bg-surface p-1 xl:inline-flex"
    >
      <span className="px-2 text-sm font-semibold text-text-body">{label}</span>
      {options.map((opt) => {
        const active = scale === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => pick(opt.value)}
            className={
              active
                ? "min-h-[36px] min-w-[38px] cursor-pointer rounded-[8px] bg-primary px-2.5 text-sm font-extrabold text-white"
                : "min-h-[36px] min-w-[38px] cursor-pointer rounded-[8px] bg-transparent px-2.5 text-sm font-bold text-text-dark hover:bg-violet-soft hover:text-primary"
            }
          >
            {opt.text}
          </button>
        );
      })}
    </div>
  );
}
