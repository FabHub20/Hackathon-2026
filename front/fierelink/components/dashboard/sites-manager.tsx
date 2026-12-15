"use client";

import { useState } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import { DetailCard, EmptyState } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { OsmCanvas } from "@/components/map/osm-canvas";
import { Button, ButtonLink } from "@/components/ui/button";
import { Fieldset, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import {
  DEFAULT_CORSICA_CENTER,
  type LatLngTuple,
  formatCoord,
  parseCoordString,
} from "@/lib/map-geometry";

/** Manage a fair's sites with click-to-pick OpenStreetMap coordinates. */
export function SitesManager({
  sites,
  mapHref,
  onCreate,
  onUpdate,
  onDelete,
  t,
  common,
  errors,
}: {
  sites: Schemas["SiteRead"][];
  mapHref: string;
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (siteId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (siteId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  t: Dictionary["dashboard"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const [editing, setEditing] = useState<Schemas["SiteRead"] | null>(null);
  const [lat, setLat] = useState<string>("");
  const [lng, setLng] = useState<string>("");

  function startEdit(site: Schemas["SiteRead"]) {
    setEditing(site);
    setLat(site.latitude ?? "");
    setLng(site.longitude ?? "");
  }

  function resetForm() {
    setEditing(null);
    setLat("");
    setLng("");
  }

  const latNum = parseCoordString(lat);
  const lngNum = parseCoordString(lng);
  const draftPoint: LatLngTuple | null =
    latNum !== null && lngNum !== null ? [latNum, lngNum] : null;
  const center: LatLngTuple = draftPoint ?? DEFAULT_CORSICA_CENTER;

  const siteMarkers = sites
    .map((site) => {
      const sLat = parseCoordString(site.latitude);
      const sLng = parseCoordString(site.longitude);
      if (sLat === null || sLng === null) return null;
      return { id: site.id, label: site.name, position: [sLat, sLng] as LatLngTuple };
    })
    .filter((marker): marker is NonNullable<typeof marker> => marker !== null);

  const formAction = editing ? onUpdate.bind(null, editing.id) : onCreate;
  const labels = {
    name: t.siteName,
    address: t.siteAddress,
    latitude: t.latitude,
    longitude: t.longitude,
  };

  return (
    <div className="space-y-8">
      {sites.length === 0 ? (
        <EmptyState message={t.noSites} />
      ) : (
        <ul className="space-y-4">
          {sites.map((site) => (
            <li key={site.id}>
              <DetailCard
                title={site.name}
                actions={
                  <>
                    <ButtonLink href={`${mapHref}?site=${site.id}`} variant="secondary">
                      {t.openSiteMap}
                    </ButtonLink>
                    <Button type="button" variant="secondary" onClick={() => startEdit(site)}>
                      {t.edit}
                    </Button>
                    <ActionButton
                      action={onDelete.bind(null, site.id)}
                      label={t.delete}
                      pendingLabel={common.sending}
                      doneMessage={t.siteDeleted}
                      errors={errors}
                      errorTitle={common.errorSummary}
                      variant="secondary"
                    />
                  </>
                }
              >
                <div className="space-y-1 text-lg">
                  {site.address && <p>{site.address}</p>}
                  {site.latitude && site.longitude && (
                    <p className="text-base text-text-body">
                      GPS : {site.latitude}, {site.longitude}
                    </p>
                  )}
                </div>
              </DetailCard>
            </li>
          ))}
        </ul>
      )}

      <CrudForm
        key={editing?.id ?? "new-site"}
        action={formAction}
        labels={labels}
        errors={errors}
        errorTitle={common.errorSummary}
        submitLabel={editing ? common.save : t.addSite}
        pendingLabel={common.sending}
        doneMessage={t.siteSaved}
        extraActions={
          editing && (
            <Button type="button" variant="secondary" onClick={resetForm}>
              {t.cancel}
            </Button>
          )
        }
      >
        {(field) => (
          <Fieldset legend={editing ? t.editSite : t.addSite}>
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="name"
                id="site-name"
                label={t.siteName}
                defaultValue={editing?.name ?? ""}
                error={field("name")}
              />
              <TextField
                name="address"
                id="site-address"
                label={t.siteAddress}
                defaultValue={editing?.address ?? ""}
                optionalLabel={common.optional}
                error={field("address")}
              />
            </div>
            <p className="text-base text-text-body">{t.siteCoordsHint}</p>
            <OsmCanvas
              ariaLabel={t.sitesTitle}
              center={center}
              zoom={draftPoint ? 15 : 12}
              heightClass="h-72"
              sites={siteMarkers}
              mode="pick-point"
              draftPoint={draftPoint}
              onPickPoint={([pickedLat, pickedLng]) => {
                setLat(formatCoord(pickedLat));
                setLng(formatCoord(pickedLng));
              }}
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="latitude"
                id="site-latitude"
                label={t.latitude}
                inputMode="decimal"
                value={lat}
                onChange={(event) => setLat(event.target.value)}
                optionalLabel={common.optional}
                error={field("latitude")}
              />
              <TextField
                name="longitude"
                id="site-longitude"
                label={t.longitude}
                inputMode="decimal"
                value={lng}
                onChange={(event) => setLng(event.target.value)}
                optionalLabel={common.optional}
                error={field("longitude")}
              />
            </div>
          </Fieldset>
        )}
      </CrudForm>
    </div>
  );
}
