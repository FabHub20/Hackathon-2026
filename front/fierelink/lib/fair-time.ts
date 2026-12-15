/**
 * Wall-clock times of a fair. Fairs take place in Corsica or Italy, on Central European Time,
 * whatever the time zone of the person filling in a form.
 */

export const FAIR_TIME_ZONE = "Europe/Paris";

type Interval = { start: number; end: number };

/** UTC offset of the fair's time zone on a given day, such as "+02:00". */
function offsetOn(date: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: FAIR_TIME_ZONE,
    timeZoneName: "longOffset",
  }).formatToParts(new Date(`${date}T12:00:00Z`));
  const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
  return /GMT([+-]\d{2}:\d{2})/.exec(name)?.[1] ?? "+00:00";
}

/** ISO date-time with offset for a day ("2027-07-10") and a time ("09:00") at the fair. */
export function fairDateTime(date: string, time: string): string {
  return `${date}T${time}:00${offsetOn(date)}`;
}

/** Value of a datetime-local input, read as fair time. */
export function fromLocalInput(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(value);
  return match ? fairDateTime(match[1], match[2]) : undefined;
}

function partsOf(iso: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: FAIR_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

/** Value for a datetime-local input showing an API date-time in fair time. */
export function toLocalInput(iso: string): string {
  const p = partsOf(iso);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Fair day ("2027-07-10") of an API date-time. */
export function fairDay(iso: string): string {
  const p = partsOf(iso);
  return `${p.year}-${p.month}-${p.day}`;
}

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Every day from `start` to `end`, both included. */
export function daysBetween(start: string, end: string): string[] {
  const days: string[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

/** Join touching or overlapping intervals, so a morning and an afternoon cover a lunch shift. */
export function mergeIntervals(intervals: Interval[]): Interval[] {
  const merged: Interval[] = [];
  for (const interval of [...intervals].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end);
    else merged.push({ ...interval });
  }
  return merged;
}

export function toInterval(slot: { starts_at: string; ends_at: string }): Interval {
  return { start: Date.parse(slot.starts_at), end: Date.parse(slot.ends_at) };
}

export function covers(intervals: Interval[], wanted: Interval): boolean {
  return intervals.some((interval) => interval.start <= wanted.start && wanted.end <= interval.end);
}

/** Simple half-day slots offered to volunteers on their phone. */
export const availabilitySlots = [
  { key: "morning", start: "08:00", end: "13:00" },
  { key: "afternoon", start: "13:00", end: "19:00" },
  { key: "evening", start: "19:00", end: "23:00" },
] as const;

export type AvailabilitySlotKey = (typeof availabilitySlots)[number]["key"];

/** A fair lasts a few days: more boxes than this would only mean mistyped dates. */
export const MAX_AVAILABILITY_DAYS = 31;

/**
 * Days a volunteer can declare: from the day before the fair (set-up) to its last day,
 * past days left out, and never more than a month of boxes.
 */
export function availabilityDays(fair: { start_date: string; end_date: string }, today: string): string[] {
  const setUp = addDays(fair.start_date, -1);
  const first = setUp > today ? setUp : today;
  if (first > fair.end_date) return [];
  const last = addDays(first, MAX_AVAILABILITY_DAYS - 1);
  return daysBetween(first, last < fair.end_date ? last : fair.end_date);
}

/**
 * Time of the request, for server pages rendered per request (after reading the session):
 * what has expired or is still to come is decided once, when the page is built.
 */
export function requestTime(): Date {
  return new Date();
}
