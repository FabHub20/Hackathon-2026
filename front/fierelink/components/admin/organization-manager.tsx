"use client";

import Link from "next/link";

import { RecordManager, type RecordTexts } from "@/components/dashboard/record-manager";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField, TextArea, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

export type OrganizationLabels = {
  name: string;
  slug: string;
  slugHint: string;
  country: string;
  defaultLocale: string;
  legalIdType: string;
  legalIdTypeNone: string;
  legalId: string;
  federation: string;
  address: string;
  iban: string;
  ibanHint: string;
  /** "Open the {name} area". */
  open: string;
  optional: string;
};

/** Associations of the platform, created and edited by a platform administrator. */
export function OrganizationManager({
  organizations,
  countries,
  locales,
  legalIdTypes,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  texts,
  errors,
  areaHref,
}: {
  /** Path prefix of the association areas, e.g. "/fr/dashboard/organizations". */
  areaHref: string;
  organizations: Schemas["OrganizationRead"][];
  countries: Option[];
  locales: Option[];
  legalIdTypes: Option[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: OrganizationLabels;
  texts: RecordTexts;
  errors: ErrorMessages;
}) {
  const countryLabel = new Map(countries.map((option) => [option.value, option.label]));
  return (
    <RecordManager
      formId="organization"
      items={organizations}
      title={(organization) => organization.name}
      details={(organization) => (
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-lg">
          <li>{countryLabel.get(organization.country) ?? organization.country}</li>
          <li>{organization.slug}</li>
          {organization.federation && <li>{organization.federation}</li>}
          <li>
            <Link href={`${areaHref}/${organization.id}`} className="font-semibold text-primary underline">
              {labels.open.replace("{name}", organization.name)}
            </Link>
          </li>
        </ul>
      )}
      onCreate={onCreate}
      onUpdate={onUpdate}
      onDelete={onDelete}
      labels={{ name: labels.name, slug: labels.slug, country: labels.country, bank_iban: labels.iban }}
      targets={{ name: "organization-name", slug: "organization-slug", country: "organization-country", bank_iban: "organization-iban" }}
      texts={texts}
      errors={errors}
      renderFields={(editing, field) => (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="name"
              id="organization-name"
              label={labels.name}
              autoComplete="organization"
              defaultValue={editing?.name}
              error={field("name")}
            />
            <TextField
              name="slug"
              id="organization-slug"
              label={labels.slug}
              hint={labels.slugHint}
              defaultValue={editing?.slug}
              error={field("slug")}
            />
            <SelectField
              name="country"
              id="organization-country"
              label={labels.country}
              options={countries}
              defaultValue={editing?.country ?? "FR"}
              error={field("country")}
            />
            <SelectField
              name="default_locale"
              id="organization-locale"
              label={labels.defaultLocale}
              options={locales}
              defaultValue={editing?.default_locale ?? "fr"}
              error={field("default_locale")}
            />
            <SelectField
              name="legal_id_type"
              id="organization-legal-type"
              label={labels.legalIdType}
              options={[{ value: "", label: labels.legalIdTypeNone }, ...legalIdTypes]}
              defaultValue={editing?.legal_id_type ?? ""}
              optionalLabel={labels.optional}
              error={field("legal_id_type")}
            />
            <TextField
              name="legal_id"
              id="organization-legal-id"
              label={labels.legalId}
              defaultValue={editing?.legal_id ?? ""}
              optionalLabel={labels.optional}
              error={field("legal_id")}
            />
            <TextField
              name="federation"
              id="organization-federation"
              label={labels.federation}
              defaultValue={editing?.federation ?? ""}
              optionalLabel={labels.optional}
              error={field("federation")}
            />
            <TextField
              name="bank_iban"
              id="organization-iban"
              label={labels.iban}
              hint={labels.ibanHint}
              autoComplete="off"
              defaultValue={editing?.bank_iban ?? ""}
              optionalLabel={labels.optional}
              error={field("bank_iban")}
            />
          </div>
          <TextArea
            name="address"
            id="organization-address"
            label={labels.address}
            rows={3}
            autoComplete="street-address"
            defaultValue={editing?.address ?? ""}
            optionalLabel={labels.optional}
            error={field("address")}
          />
        </>
      )}
    />
  );
}
