"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import { EditableList, ItemActions } from "@/components/dashboard/editable-list";
import { LocalizedFields } from "@/components/dashboard/localized-fields";
import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { CheckboxField, Fieldset, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { localOfferTypes } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

type LocalOffer = Schemas["LocalOfferRead"];

const FIELDS = ["type", "name", "description_fr", "description_it", "description_co", "address", "phone", "url"];

/** Accommodation, restaurants and activities shown to the fair's visitors. */
export function LocalOffersManager({
  offers,
  onSave,
  onDelete,
  locale,
  dict,
}: {
  offers: LocalOffer[];
  onSave: (id: string | null, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  dict: Pick<Dictionary, "communication" | "common" | "enums" | "dashboard"> & { errors: ErrorMessages };
}) {
  const t = dict.communication;
  const labels: Record<string, string> = {
    type: t.offerType,
    name: t.offerName,
    description_fr: t.offerDescriptionFr,
    description_it: t.offerDescriptionIt,
    description_co: t.offerDescriptionCo,
    address: t.offerAddress,
    phone: t.offerPhone,
    url: t.offerUrl,
  };
  const id = (name: string) => `local_offer_${name}`;

  return (
    <EditableList<LocalOffer>
      cancelLabel={dict.dashboard.cancel}
      renderList={(edit) =>
        offers.length === 0 ? (
          <EmptyState message={t.noOffers} />
        ) : (
          <ul className="space-y-4">
            {offers.map((offer) => (
              <li key={offer.id}>
                <DetailCard
                  title={offer.name}
                  badge={
                    <>
                      <StatusBadge>{dict.enums.localOfferType[offer.type]}</StatusBadge>
                      <StatusBadge tone="primary">
                        {offer.fair_id ? t.scopeThisFair : t.scopeAllFairs}
                      </StatusBadge>
                    </>
                  }
                  actions={
                    <ItemActions
                      name={offer.name}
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
                    {offer.description && <p>{localized(offer.description, locale)}</p>}
                    {offer.address && <p>{offer.address}</p>}
                    {offer.phone && <p>{offer.phone}</p>}
                    {offer.url && <p className="break-all">{offer.url}</p>}
                  </div>
                </DetailCard>
              </li>
            ))}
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
              <div className="grid gap-6 sm:grid-cols-2">
                <SelectField
                  name="type"
                  id={id("type")}
                  label={t.offerType}
                  options={localOfferTypes.map((value) => ({
                    value,
                    label: dict.enums.localOfferType[value],
                  }))}
                  defaultValue={editing?.type ?? "accommodation"}
                  error={field("type")}
                />
                <TextField
                  name="name"
                  id={id("name")}
                  label={t.offerName}
                  defaultValue={editing?.name ?? ""}
                  error={field("name")}
                />
              </div>
              <LocalizedFields
                prefix="description"
                idPrefix={id("description")}
                labels={{ fr: t.offerDescriptionFr, it: t.offerDescriptionIt, co: t.offerDescriptionCo }}
                values={editing?.description}
                multiline
                frenchOptional
                optionalLabel={dict.common.optional}
                field={field}
              />
              <TextField
                name="address"
                id={id("address")}
                label={t.offerAddress}
                autoComplete="off"
                defaultValue={editing?.address ?? ""}
                optionalLabel={dict.common.optional}
                error={field("address")}
              />
              <div className="grid gap-6 sm:grid-cols-2">
                <TextField
                  name="phone"
                  id={id("phone")}
                  label={t.offerPhone}
                  type="tel"
                  autoComplete="off"
                  defaultValue={editing?.phone ?? ""}
                  optionalLabel={dict.common.optional}
                  error={field("phone")}
                />
                <TextField
                  name="url"
                  id={id("url")}
                  label={t.offerUrl}
                  hint={t.offerUrlHint}
                  type="url"
                  defaultValue={editing?.url ?? ""}
                  optionalLabel={dict.common.optional}
                  error={field("url")}
                />
              </div>
              <CheckboxField
                name="all_fairs"
                id={id("all_fairs")}
                label={t.offerAllFairs}
                hint={t.offerAllFairsHint}
                defaultChecked={editing ? editing.fair_id === null : false}
              />
            </Fieldset>
          )}
        </CrudForm>
      )}
    />
  );
}
