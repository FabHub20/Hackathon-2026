import Link from "next/link";

import { CheckboxField, Fieldset } from "@/components/ui/fields";

export function ConsentFieldset({
  legend,
  label,
  hint,
  privacyLabel,
  privacyHref,
  newTab,
  error,
}: {
  legend: string;
  label: string;
  hint: string;
  privacyLabel: string;
  privacyHref: string;
  /** Announces that the link opens a new tab, so the form being filled stays in place. */
  newTab: string;
  error?: string;
}) {
  return (
    <Fieldset legend={legend}>
      <CheckboxField name="consent" label={label} hint={hint} error={error} required />
      <p className="text-lg">
        <Link href={privacyHref} className="underline" target="_blank">
          {privacyLabel}
          <span className="sr-only"> {newTab}</span>
        </Link>
      </p>
    </Fieldset>
  );
}
