import type { SurveyStep } from "./answers";
import { TEXT_MAX_LENGTH } from "./answers";

const choiceClass =
  "flex min-h-14 cursor-pointer items-center gap-4 rounded-xl border-2 border-text-body p-4 text-lg text-text-dark has-checked:border-primary has-checked:bg-secondary-light";

const inputClass =
  "mt-2 block w-full rounded-lg border-2 border-text-body bg-bg-main px-4 py-3 text-lg text-text-dark aria-invalid:border-danger";

/** The answer controls of one question, labelled by the question heading. */
export function QuestionInput({
  step,
  values,
  onChange,
  labelledBy,
  describedBy,
  invalid,
  scale,
  textHint,
}: {
  step: SurveyStep;
  values: string[];
  onChange: (values: string[]) => void;
  labelledBy: string;
  describedBy?: string;
  invalid: boolean;
  scale: { low: string; high: string };
  textHint: string;
}) {
  const aria = {
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    "aria-invalid": invalid || undefined,
  };

  if (step.type === "short_text") {
    return (
      <>
        <p id={`${step.id}-limit`} className="text-base">
          {textHint}
        </p>
        <textarea
          {...aria}
          aria-describedby={[describedBy, `${step.id}-limit`].filter(Boolean).join(" ")}
          rows={4}
          maxLength={TEXT_MAX_LENGTH}
          value={values[0] ?? ""}
          onChange={(event) => onChange([event.target.value])}
          className={inputClass}
        />
      </>
    );
  }

  if (step.type === "number") {
    return (
      <input
        {...aria}
        type="text"
        inputMode="decimal"
        value={values[0] ?? ""}
        onChange={(event) => onChange([event.target.value])}
        className={`${inputClass} max-w-48`}
      />
    );
  }

  if (step.type === "scale_1_5") {
    return (
      <fieldset
        {...aria}
        aria-describedby={[describedBy, `${step.id}-scale`].filter(Boolean).join(" ")}
      >
        <p id={`${step.id}-scale`} className="mb-3 flex justify-between gap-4 text-base">
          <span>{scale.low}</span>
          <span>{scale.high}</span>
        </p>
        <div className="grid grid-cols-5 gap-2 sm:gap-4">
          {["1", "2", "3", "4", "5"].map((value) => (
            <label
              key={value}
              // The radio itself is hidden: its focus ring is drawn on the label.
              className={`${choiceClass} justify-center text-2xl font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-text-dark`}
            >
              <input
                type="radio"
                name={step.id}
                value={value}
                checked={values[0] === value}
                onChange={() => onChange([value])}
                className="sr-only"
              />
              {value}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  const multiple = step.type === "multiple_choice";
  return (
    <fieldset {...aria} className="space-y-3">
      {step.options.map((option) => (
        <label key={option.value} className={choiceClass}>
          <input
            type={multiple ? "checkbox" : "radio"}
            name={step.id}
            value={option.value}
            checked={values.includes(option.value)}
            onChange={(event) => {
              if (!multiple) return onChange([option.value]);
              onChange(
                event.target.checked
                  ? [...values, option.value]
                  : values.filter((value) => value !== option.value),
              );
            }}
            className="size-7 shrink-0 accent-primary"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
