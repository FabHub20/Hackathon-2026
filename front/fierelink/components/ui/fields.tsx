import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

type Common = {
  name: string;
  /** Defaults to the name; needed when one page shows several forms with the same field. */
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  /** Shown next to the label of fields that may stay empty, e.g. "optional". */
  optionalLabel?: string;
};

const control =
  "mt-2 block min-h-[52px] w-full min-w-0 rounded-[12px] border border-[#8C7B66] bg-bg-main px-4 py-3 text-lg text-text-dark transition-colors focus:border-primary aria-invalid:border-2 aria-invalid:border-danger";

/** Date and time pickers are wide: on narrow screens they shrink so the minutes stay visible at 320 px. */
const compactDateTime = "max-sm:px-2 max-sm:text-[15px]";

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

function Label({ id, label, optionalLabel }: { id: string } & Pick<Common, "label" | "optionalLabel">) {
  return (
    <label htmlFor={id} className="block text-lg font-bold text-text-dark">
      {label}
      {optionalLabel && <span className="font-normal text-text-body"> ({optionalLabel})</span>}
    </label>
  );
}

function HintAndError({ id, hint, error }: { id: string } & Pick<Common, "hint" | "error">) {
  return (
    <>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-base text-text-body">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-base font-bold text-danger">
          <span aria-hidden="true">✕ </span>
          {error}
        </p>
      )}
    </>
  );
}

export function TextField({
  name,
  id = name,
  label,
  hint,
  error,
  optionalLabel,
  ...input
}: Common & Omit<InputHTMLAttributes<HTMLInputElement>, "name">) {
  return (
    <div className="min-w-0">
      <Label id={id} label={label} optionalLabel={optionalLabel} />
      <HintAndError id={id} hint={hint} error={error} />
      <input
        id={id}
        name={name}
        required={!optionalLabel}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={input.type === "datetime-local" ? `${control} ${compactDateTime}` : control}
        {...input}
      />
    </div>
  );
}

export function TextArea({
  name,
  id = name,
  label,
  hint,
  error,
  optionalLabel,
  ...textarea
}: Common & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  return (
    <div className="min-w-0">
      <Label id={id} label={label} optionalLabel={optionalLabel} />
      <HintAndError id={id} hint={hint} error={error} />
      <textarea
        id={id}
        name={name}
        rows={4}
        required={!optionalLabel}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={control}
        {...textarea}
      />
    </div>
  );
}

export type Option = { value: string; label: string };

export function SelectField({
  name,
  id = name,
  label,
  hint,
  error,
  optionalLabel,
  options,
  ...select
}: Common & { options: Option[] } & Omit<SelectHTMLAttributes<HTMLSelectElement>, "name">) {
  return (
    <div className="min-w-0">
      <Label id={id} label={label} optionalLabel={optionalLabel} />
      <HintAndError id={id} hint={hint} error={error} />
      <select
        id={id}
        name={name}
        required={!optionalLabel}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={control}
        {...select}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CheckboxField({
  name,
  id = name,
  label,
  hint,
  error,
  ...input
}: Omit<Common, "optionalLabel"> & Omit<InputHTMLAttributes<HTMLInputElement>, "name" | "type">) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="flex min-h-[52px] cursor-pointer items-center gap-3.5 rounded-[14px] border border-track bg-bg-surface px-4 py-2.5 text-lg text-text-dark transition-colors hover:bg-violet-soft/60"
      >
        <input
          id={id}
          name={name}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className="size-7 shrink-0 accent-primary"
          {...input}
        />
        <span className="font-semibold">{label}</span>
      </label>
      <HintAndError id={id} hint={hint} error={error} />
    </div>
  );
}

/** A group of related fields on a warm editorial surface, announced with its title. */
export function Fieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-6 rounded-[20px] border border-track bg-bg-main p-6 shadow-[0_6px_20px_rgba(60,30,10,0.06)]">
      <legend className="disp rounded-[10px] bg-violet-soft px-3.5 py-1 text-lg font-extrabold text-primary">
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}

/** Invisible to people, filled in by spam robots: the API ignores such submissions. */
export function Honeypot({ label }: { label: string }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label htmlFor="fax_number">{label}</label>
      <input id="fax_number" name="fax_number" type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );
}
