// Fairs take place in Corsica or Italy, both on Central European Time: organizers type local
// times, whatever the time zone of the server or of their phone.
const TIME_ZONE = "Europe/Paris";

const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function localParts(instant: Date): Record<"year" | "month" | "day" | "hour" | "minute", string> {
  const found = Object.fromEntries(parts.formatToParts(instant).map((part) => [part.type, part.value]));
  return { year: found.year, month: found.month, day: found.day, hour: found.hour, minute: found.minute };
}

/** Value for an <input type="datetime-local">, such as "2027-07-10T14:30", in fair time. */
export function toLocalInput(iso: string): string {
  const { year, month, day, hour, minute } = localParts(new Date(iso));
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

function offsetMinutes(utcMs: number): number {
  const { year, month, day, hour, minute } = localParts(new Date(utcMs));
  const local = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  return Math.round((local - utcMs) / 60_000);
}

/** ISO instant of a fair-time "YYYY-MM-DDTHH:mm", or undefined when the value is malformed. */
export function fromLocalInput(value: string): string | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return undefined;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);
  // The offset is read at the guessed instant, then again once corrected, for DST changes.
  const guess = wallClock - offsetMinutes(wallClock) * 60_000;
  return new Date(wallClock - offsetMinutes(guess) * 60_000).toISOString();
}
