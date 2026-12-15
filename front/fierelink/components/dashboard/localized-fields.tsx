import type { FieldErrorLookup } from "@/components/dashboard/crud-form";
import { TextArea, TextField } from "@/components/ui/fields";
import { localeNames } from "@/lib/i18n/config";
import { fill } from "@/lib/i18n/format";

type Languages = { fr: string; it: string; co: string };

/**
 * One field per language, named `${prefix}_fr`, `_it` and `_co`. French is the reference
 * text; Italian and Corsican stay optional, and visitors fall back to French.
 */
export function LocalizedFields({
  prefix,
  idPrefix = prefix,
  labels,
  values,
  multiline = false,
  frenchOptional = false,
  optionalLabel,
  field,
}: {
  prefix: string;
  /** Distinct ids when several forms on one page use the same prefix. */
  idPrefix?: string;
  labels: Languages;
  values?: Partial<Record<string, string>> | null;
  multiline?: boolean;
  frenchOptional?: boolean;
  optionalLabel: string;
  field: FieldErrorLookup;
}) {
  const Control = multiline ? TextArea : TextField;
  return (
    <>
      <Control
        name={`${prefix}_fr`}
        id={`${idPrefix}_fr`}
        label={labels.fr}
        defaultValue={values?.fr ?? ""}
        optionalLabel={frenchOptional ? optionalLabel : undefined}
        error={field(`${prefix}_fr`)}
      />
      <div className="grid gap-6 sm:grid-cols-2">
        {(["it", "co"] as const).map((lang) => (
          <Control
            key={lang}
            name={`${prefix}_${lang}`}
            id={`${idPrefix}_${lang}`}
            label={labels[lang]}
            lang={lang}
            defaultValue={values?.[lang] ?? ""}
            optionalLabel={optionalLabel}
            error={field(`${prefix}_${lang}`)}
          />
        ))}
      </div>
    </>
  );
}

/** Tells organizers which translations of a text are still missing, if any. */
export function MissingTranslations({
  value,
  template,
}: {
  value: Partial<Record<string, string>> | null | undefined;
  /** Message with a {languages} placeholder. */
  template: string;
}) {
  const missing = (["it", "co"] as const).filter((lang) => !value?.[lang]);
  if (missing.length === 0) return null;
  return (
    <p className="text-base">
      {fill(template, { languages: missing.map((lang) => localeNames[lang]).join(", ") })}
    </p>
  );
}
