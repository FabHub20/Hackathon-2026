import type { ReactNode } from "react";

import { SectionTitle } from "@/components/page-title";

export type BadgeTone = "neutral" | "primary" | "success" | "warning" | "danger";

const badgeStyles: Record<BadgeTone, { cls: string; icon: string }> = {
  neutral: {
    cls: "border border-track bg-bg-surface text-text-dark",
    icon: "○",
  },
  primary: {
    cls: "border border-transparent bg-primary text-text-light",
    icon: "●",
  },
  success: {
    cls: "border border-[#CBE5D4] bg-success-light text-success",
    icon: "✓",
  },
  warning: {
    cls: "border border-[#E7C98F] bg-secondary-light text-[#6B4A12]",
    icon: "!",
  },
  danger: {
    cls: "border border-[#F5B7B7] bg-danger-light text-danger",
    icon: "✕",
  },
};

/** High-contrast status pill that always pairs icon + color + border + text. */
export function StatusBadge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  const style = badgeStyles[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-bold ${style.cls}`}
    >
      <span aria-hidden="true" className="text-xs leading-none">
        {style.icon}
      </span>
      <span>{children}</span>
    </span>
  );
}

/** Titled dashboard section with optional right-aligned action. */
export function DashboardSection({
  id,
  title,
  intro,
  action,
  level = 2,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  action?: ReactNode;
  level?: 2 | 3;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-10 first:mt-0">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-track pb-3">
        <div>
          <SectionTitle id={id} level={level}>
            {title}
          </SectionTitle>
          {intro && <p className="mt-1 text-base text-text-body">{intro}</p>}
        </div>
        {action && <div className="max-w-full">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** Single warm metric card for dashboard overviews. */
export function StatCard({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  tone?: "neutral" | "accent" | "warning";
}) {
  const frame =
    tone === "accent"
      ? "border-t-4 border-t-primary bg-violet-soft/50"
      : tone === "warning"
        ? "border-t-4 border-t-danger bg-danger-light/50"
        : "border-t-4 border-t-secondary bg-bg-main";
  return (
    <div
      className={`rounded-[18px] border border-track p-5 shadow-[0_4px_14px_rgba(60,30,10,0.05)] ${frame}`}
    >
      <p className="text-sm font-bold text-text-body">{label}</p>
      <p className="disp mt-2 text-3xl font-extrabold text-text-dark">{value}</p>
    </div>
  );
}

export function StatGrid({
  wideValues = false,
  children,
}: {
  wideValues?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        wideValues
          ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
      }
    >
      {children}
    </div>
  );
}

/** Consistent empty-state block with an optional primary CTA. */
export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="rounded-[20px] border border-dashed border-track bg-bg-main p-6">
      <p className="text-lg font-bold text-text-dark">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Framed warm container used for CRUD detail cards and sub-forms. */
export function DetailCard({
  title,
  badge,
  actions,
  level = 3,
  children,
}: {
  title?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  level?: 3 | 4;
  children: ReactNode;
}) {
  const Heading = level === 4 ? "h4" : "h3";
  return (
    <div className="rounded-[20px] border border-track bg-bg-main p-5 shadow-[0_6px_20px_rgba(60,30,10,0.06)] sm:p-6">
      {(title || badge || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-track pb-3">
          <div className="flex flex-wrap items-center gap-3">
            {title && <Heading className="disp text-xl font-extrabold text-text-dark">{title}</Heading>}
            {badge}
          </div>
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
