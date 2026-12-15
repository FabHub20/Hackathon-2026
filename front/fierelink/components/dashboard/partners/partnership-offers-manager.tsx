"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import { EditableList, ItemActions } from "@/components/dashboard/editable-list";
import { LocalizedFields, MissingTranslations } from "@/components/dashboard/localized-fields";
import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { CheckboxField, Fieldset, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { bookletFormats } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatMoney, localized } from "@/lib/i18n/format";

type Offer = Schemas["PartnershipOfferRead"];

const FIELDS = [
  "code",
  "name_fr",
  "name_it",
  "name_co",
  "benefits_fr",
  "benefits_it",
  "benefits_co",
  "price",
  "booklet_format",
  "booklet_page_fraction",
  "sort_order",
];

/** Offers listed on the "Become a partner" page: price, benefits and where the logo goes. */
export function PartnershipOffersManager({
  offers,
  onSave,
  onDelete,
  locale,
  dict,
}: {
  offers: Offer[];
  onSave: (id: string | null, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  dict: Pick<Dictionary, "partners" | "common" | "enums" | "dashboard"> & { errors: ErrorMessages };
}) {
  const t = dict.partners;
  const labels: Record<string, string> = {
    code: t.offerCode,
    name_fr: t.offerNameFr,
    name_it: t.offerNameIt,
    name_co: t.offerNameCo,
    benefits_fr: t.benefitsFr,
    benefits_it: t.benefitsIt,
    benefits_co: t.benefitsCo,
    price: t.price,
    booklet_format: t.bookletFormat,
    booklet_page_fraction: t.pageFraction,
    sort_order: t.sortOrder,
  };
  const id = (name: string) => `offer_${name}`;

  return (
    <EditableList<Offer>
      cancelLabel={dict.dashboard.cancel}
      renderList={(edit) =>
        offers.length === 0 ? (
          <EmptyState message={t.noOffers} />
        ) : (
          <ul className="space-y-4">
            {offers.map((offer) => {
              const name = localized(offer.name, locale);
              return (
                <li key={offer.id}>
                  <DetailCard
                    title={`${name} · ${formatMoney(offer.price, locale)}`}
                    badge={
                      offer.booklet_format && (
                        <StatusBadge>{dict.enums.bookletFormat[offer.booklet_format]}</StatusBadge>
                      )
                    }
                    actions={
                      <ItemActions
                        name={name}
                        onEdit={() => edit(offer)}
                        deleteAction={onDelete.bind(null, offer.id)}
                        labels={{
                          edit: dict.dashboard.edit,
                          delete: dict.dashboard.delete,
                          deleted: t.offerDeleted,
                          sending: dict.common.sending,
                          errorSummary: dict.common.errorSummary,
                        }}
                        errors={dict.errors}
                      />
                    }
                  >
                    <div className="space-y-1 text-lg">
                      {offer.benefits && <p>{localized(offer.benefits, locale)}</p>}
                      <ul className="text-base">
                        {offer.shown_on_website && <li>{t.shownOnWebsite}</li>}
                        {offer.shown_on_map && <li>{t.shownOnMap}</li>}
                      </ul>
                      <MissingTranslations value={offer.name} template={dict.common.translationsMissing} />
                    </div>
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )
      }
      renderForm={(editing, cancel, formKey) => (
        <CrudForm
          key={formKey}
          action={onSave.bind(null, editing?.id ?? null)}
          labels={labels}
          targets={Object.fromEntries(FIELDS.map((name) => [name, id(name)]))}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={editing ? dict.common.save : t.addOffer}
          pendingLabel={dict.common.sending}
          doneMessage={t.offerSaved}
          extraActions={cancel}
          resetOnSuccess={!editing}
        >
          {(field) => (
            <Fieldset legend={editing ? t.editOffer : t.addOffer}>
              <LocalizedFields
                prefix="name"
                idPrefix={id("name")}
                labels={{ fr: t.offerNameFr, it: t.offerNameIt, co: t.offerNameCo }}
                values={editing?.name}
                optionalLabel={dict.common.optional}
                field={field}
              />
              <div className="grid gap-6 sm:grid-cols-2">
                <TextField
                  name="code"
                  id={id("code")}
                  label={t.offerCode}
                  hint={t.offerCodeHint}
                  defaultValue={editing?.code ?? ""}
                  error={field("code")}
                />
                <TextField
                  name="price"
                  id={id("price")}
                  label={t.price}
                  inputMode="decimal"
                  defaultValue={editing?.price ?? ""}
                  error={field("price")}
                />
              </div>
              <LocalizedFields
                prefix="benefits"
                idPrefix={id("benefits")}
                labels={{ fr: t.benefitsFr, it: t.benefitsIt, co: t.benefitsCo }}
                values={editing?.benefits}
                multiline
                frenchOptional
                optionalLabel={dict.common.optional}
                field={field}
              />
              <div className="grid gap-6 sm:grid-cols-3">
                <SelectField
                  name="booklet_format"
                  id={id("booklet_format")}
                  label={t.bookletFormat}
                  options={[
                    { value: "", label: t.noBookletFormat },
                    ...bookletFormats.map((value) => ({ value, label: dict.enums.bookletFormat[value] })),
                  ]}
                  defaultValue={editing?.booklet_format ?? ""}
                  optionalLabel={dict.common.optional}
                  error={field("booklet_format")}
                />
                <TextField
                  name="booklet_page_fraction"
                  id={id("booklet_page_fraction")}
                  label={t.pageFraction}
                  hint={t.pageFractionHint}
                  inputMode="decimal"
                  defaultValue={editing?.booklet_page_fraction ?? ""}
                  optionalLabel={dict.common.optional}
                  error={field("booklet_page_fraction")}
                />
                <TextField
                  name="sort_order"
                  id={id("sort_order")}
                  label={t.sortOrder}
                  type="number"
                  min={0}
                  defaultValue={editing?.sort_order ?? offers.length}
                  optionalLabel={dict.common.optional}
                  error={field("sort_order")}
                />
              </div>
              <CheckboxField
                name="shown_on_website"
                id={id("shown_on_website")}
                label={t.shownOnWebsite}
                defaultChecked={editing?.shown_on_website ?? true}
              />
              <CheckboxField
                name="shown_on_map"
                id={id("shown_on_map")}
                label={t.shownOnMap}
                defaultChecked={editing?.shown_on_map ?? false}
              />
            </Fieldset>
          )}
        </CrudForm>
      )}
    />
  );
}
