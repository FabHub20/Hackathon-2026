import type { ReactNode } from "react";

import { CheckboxField, Fieldset, SelectField, TextArea, TextField } from "@/components/ui/fields";
import type { Schemas } from "@/lib/api/types";
import { activityCategories, countries, legalIdTypes } from "@/lib/enums";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type RegistrationTexts = {
  form: Dictionary["registrationForm"];
  optional: string;
  activity: Dictionary["enums"]["activity"];
  legalIdType: Dictionary["enums"]["legalIdType"];
};

type Values = Partial<Schemas["PublicExhibitor"] & Schemas["PublicRegistrationRead"]>;

/** Company, activity, stand and demonstration fields, shared by the form and the edit page. */
export function RegistrationFieldsets({
  texts,
  error,
  values = {},
  children,
  activityExtra,
}: {
  texts: RegistrationTexts;
  error: (name: string) => string | undefined;
  values?: Values;
  /** Fields only the first registration asks for (company name, e-mail). */
  children?: ReactNode;
  activityExtra?: ReactNode;
}) {
  const t = texts.form;
  const optional = texts.optional;
  return (
    <>
      <Fieldset legend={t.company}>
        {children}
        <TextField
          name="contact_name"
          label={t.contactName}
          autoComplete="name"
          defaultValue={values.contact_name ?? ""}
          error={error("contact_name")}
        />
        <TextField
          name="phone"
          label={t.phone}
          type="tel"
          autoComplete="tel"
          optionalLabel={optional}
          defaultValue={values.phone ?? ""}
          error={error("phone")}
        />
        <SelectField
          name="legal_id_type"
          label={t.legalIdType}
          optionalLabel={optional}
          defaultValue={values.legal_id_type ?? ""}
          options={[
            { value: "", label: t.legalIdTypeNone },
            ...legalIdTypes.map((value) => ({ value, label: texts.legalIdType[value] })),
          ]}
          error={error("legal_id_type")}
        />
        <TextField
          name="legal_id"
          label={t.legalId}
          hint={t.legalIdHint}
          optionalLabel={optional}
          defaultValue={values.legal_id ?? ""}
          error={error("legal_id")}
        />
      </Fieldset>

      <Fieldset legend={t.activity}>
        <SelectField
          name="activity_category"
          label={t.activityCategory}
          defaultValue={values.activity_category ?? "other"}
          options={activityCategories.map((value) => ({ value, label: texts.activity[value] }))}
          error={error("activity_category")}
        />
        <TextArea
          name="activity_detail"
          label={t.activityDetail}
          optionalLabel={optional}
          defaultValue={values.activity_detail ?? ""}
          error={error("activity_detail")}
        />
        <TextField
          name="address"
          label={t.address}
          autoComplete="street-address"
          optionalLabel={optional}
          defaultValue={values.address ?? ""}
          error={error("address")}
        />
        <TextField
          name="postal_code"
          label={t.postalCode}
          autoComplete="postal-code"
          optionalLabel={optional}
          defaultValue={values.postal_code ?? ""}
          error={error("postal_code")}
        />
        <TextField
          name="city"
          label={t.city}
          autoComplete="address-level2"
          optionalLabel={optional}
          defaultValue={values.city ?? ""}
          error={error("city")}
        />
        <SelectField
          name="country"
          label={t.country}
          optionalLabel={optional}
          defaultValue={values.country ?? ""}
          options={[
            { value: "", label: "—" },
            ...countries.map((value) => ({ value, label: t[`country${value}`] })),
          ]}
          error={error("country")}
        />
        <TextField
          name="website"
          label={t.website}
          hint={t.websiteHint}
          type="url"
          autoComplete="url"
          optionalLabel={optional}
          defaultValue={values.website ?? ""}
          error={error("website")}
        />
        {activityExtra}
      </Fieldset>

      <Fieldset legend={t.stand}>
        <TextArea
          name="products"
          label={t.products}
          optionalLabel={optional}
          defaultValue={values.products ?? ""}
          error={error("products")}
        />
        <TextField
          name="linear_meters"
          label={t.linearMeters}
          hint={t.linearMetersHint}
          inputMode="decimal"
          defaultValue={values.linear_meters ?? "3"}
          error={error("linear_meters")}
        />
        <CheckboxField
          name="needs_gazebo"
          label={t.needsGazebo}
          defaultChecked={values.needs_gazebo ?? false}
          error={error("needs_gazebo")}
        />
        <CheckboxField
          name="needs_electricity"
          label={t.needsElectricity}
          defaultChecked={values.needs_electricity ?? false}
          error={error("needs_electricity")}
        />
        <TextField
          name="electricity_voltage"
          label={t.electricityVoltage}
          hint={t.electricityVoltageHint}
          inputMode="numeric"
          optionalLabel={optional}
          defaultValue={values.electricity_voltage ?? ""}
          error={error("electricity_voltage")}
        />
      </Fieldset>

      <Fieldset legend={t.demonstration}>
        <CheckboxField
          name="does_demonstration"
          label={t.doesDemonstration}
          defaultChecked={values.does_demonstration ?? false}
          error={error("does_demonstration")}
        />
        <TextArea
          name="demonstration_description"
          label={t.demonstrationDescription}
          optionalLabel={optional}
          defaultValue={values.demonstration_description ?? ""}
          error={error("demonstration_description")}
        />
      </Fieldset>
    </>
  );
}

/** Field names and their labels, for the error summary. */
export function registrationLabels(t: Dictionary["registrationForm"]): Record<string, string> {
  return {
    company_name: t.companyName,
    email: t.email,
    contact_name: t.contactName,
    phone: t.phone,
    legal_id_type: t.legalIdType,
    legal_id: t.legalId,
    activity_category: t.activityCategory,
    activity_detail: t.activityDetail,
    address: t.address,
    postal_code: t.postalCode,
    city: t.city,
    country: t.country,
    website: t.website,
    quality_labels: t.qualityLabels,
    products: t.products,
    linear_meters: t.linearMeters,
    electricity_voltage: t.electricityVoltage,
    demonstration_description: t.demonstrationDescription,
  };
}
