/** Trimmed text of a form field; empty fields are left out of the API request. */
export function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** The exact value, spaces included: for passwords. */
export function secret(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

export function checked(form: FormData, name: string): boolean {
  return form.get(name) === "on";
}

/** A file input left empty still sends an empty, unnamed file. */
export function file(form: FormData, name: string): File | undefined {
  const value = form.get(name);
  return value instanceof File && value.size > 0 ? value : undefined;
}

/** The field's value if it is one of the allowed choices. */
export function choice<T extends string>(form: FormData, name: string, allowed: readonly T[]): T | undefined {
  const value = text(form, name);
  return allowed.find((option) => option === value);
}

/** Decimal typed with a comma or a point, as people write it in French and Italian. */
export function decimal(form: FormData, name: string): string | undefined {
  return text(form, name)?.replace(",", ".");
}

/** Text typed in each language (`${prefix}_fr`, `${prefix}_it`, `${prefix}_co`), or undefined when all are empty. */
export function localizedText(form: FormData, prefix: string): Record<string, string> | undefined {
  const map: Record<string, string> = {};
  for (const lang of ["fr", "it", "co"] as const) {
    const value = text(form, `${prefix}_${lang}`);
    if (value) map[lang] = value;
  }
  return Object.keys(map).length > 0 ? map : undefined;
}

/** Whole number of a field: undefined when empty, NaN when it is not a number. */
export function integer(form: FormData, name: string): number | undefined {
  const raw = text(form, name);
  if (!raw) return undefined;
  return /^-?\d+$/.test(raw) ? Number.parseInt(raw, 10) : Number.NaN;
}

/**
 * A calendar day sent as a timestamp: midday UTC keeps the picked day in every European time
 * zone. Undefined when the field is empty.
 */
export function dayTimestamp(form: FormData, name: string): string | undefined {
  const day = text(form, name);
  return day ? `${day}T12:00:00Z` : undefined;
}

/** "YYYY-MM-DD" of an API timestamp or date, for the value of a date input. */
export function dayOf(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : "";
}
