import { StatusBadge } from "@/components/dashboard/shell";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatTime } from "@/lib/i18n/format";

/** "09:00 – 14:00" in fair time. */
export function timeRange(item: { starts_at: string; ends_at: string }, locale: Locale, t: Dictionary["volunteers"]) {
  return fill(t.timeRange, { start: formatTime(item.starts_at, locale), end: formatTime(item.ends_at, locale) });
}

/** Gaps and conflicts of a shift, always written out, never shown by colour alone. */
export function ShiftBadges({ shift, t }: { shift: Schemas["ShiftPlan"]; t: Dictionary["volunteers"] }) {
  return (
    <span className="flex flex-wrap gap-2">
      {shift.missing_count > 0 ? (
        <StatusBadge tone="warning">{fill(t.missingBadge, { count: shift.missing_count })}</StatusBadge>
      ) : (
        <StatusBadge tone="success">{t.completeBadge}</StatusBadge>
      )}
      {/* An empty shift already shows the missing people: the skill only matters once someone is on it. */}
      {shift.skill_gap && shift.active_count > 0 && <StatusBadge tone="warning">{t.skillGapBadge}</StatusBadge>}
      {shift.has_conflict && <StatusBadge tone="danger">{t.conflictBadge}</StatusBadge>}
    </span>
  );
}
