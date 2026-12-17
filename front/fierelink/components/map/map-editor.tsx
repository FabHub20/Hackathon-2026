"use client";

import { MetricLink } from "@/components/metric/entry";
import { useState } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import { EmptyState } from "@/components/dashboard/shell";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { MapDirectory } from "@/components/map/map-directory";
import {
  type InteractionMode,
  type MapStandOverlay,
  type MapZoneOverlay,
  OsmCanvas,
} from "@/components/map/osm-canvas";
import { usePolygonDraft } from "@/components/map/use-polygon-draft";
import { Button } from "@/components/ui/button";
import { CheckboxField, Fieldset, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { zoneTypes } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";
import {
  type BoundsTuple,
  DEFAULT_CORSICA_CENTER,
  type LatLngTuple,
  type MapGeometry,
  formatCoord,
  parseCoordString,
  parseGeometry,
} from "@/lib/map-geometry";

type EditorMode = "inspect" | "zone-rect" | "zone-polygon" | "stand";

export type StandOccupancy = {
  company: string;
  status: Schemas["StandStatus"];
};

/** Interactive OpenStreetMap editor + keyboard-accessible CRUD directory for zones and stands. */
export function MapEditor({
  sites,
  zones,
  stands,
  occupancy,
  initialSiteId,
  locale,
  dict,
  onCreateZone,
  onUpdateZone,
  onDeleteZone,
  onCreateStand,
  onUpdateStand,
  onDeleteStand,
}: {
  sites: Schemas["SiteRead"][];
  zones: Schemas["ZoneRead"][];
  stands: Schemas["StandRead"][];
  occupancy: Record<string, StandOccupancy>;
  initialSiteId?: string;
  locale: Locale;
  dict: Dictionary;
  onCreateZone: (siteId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdateZone: (zoneId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDeleteZone: (zoneId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onCreateStand: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdateStand: (standId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDeleteStand: (standId: string, state: ActionState, form: FormData) => Promise<ActionState>;
}) {
  const t = dict.dashboard;
  const common = dict.common;
  const errors: ErrorMessages = dict.errors;

  const [activeSiteId, setActiveSiteId] = useState(
    sites.find((s) => s.id === initialSiteId)?.id ?? sites[0]?.id ?? "",
  );
  const [editorMode, setEditorMode] = useState<EditorMode>("inspect");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [editingZone, setEditingZone] = useState<Schemas["ZoneRead"] | null>(null);
  const [zoneType, setZoneType] = useState<Schemas["ZoneType"]>("stands");
  const [zoneGeom, setZoneGeom] = useState<MapGeometry | null>(null);
  const polygon = usePolygonDraft(setZoneGeom);
  const polygonDraft = polygon.points;

  const [editingStand, setEditingStand] = useState<Schemas["StandRead"] | null>(null);
  const [standGeom, setStandGeom] = useState<MapGeometry | null>(null);

  const activeSite = sites.find((s) => s.id === activeSiteId) ?? sites[0];
  const siteZones = zones.filter((z) => z.site_id === activeSite?.id);
  const siteZoneIds = new Set(siteZones.map((z) => z.id));
  const siteStands = stands.filter((s) => siteZoneIds.has(s.zone_id));

  const siteLat = parseCoordString(activeSite?.latitude);
  const siteLng = parseCoordString(activeSite?.longitude);
  const mapCenter: LatLngTuple =
    siteLat !== null && siteLng !== null ? [siteLat, siteLng] : DEFAULT_CORSICA_CENTER;

  const zoneOverlays: MapZoneOverlay[] = siteZones
    .map((zone) => {
      const geometry = editingZone?.id === zone.id && zoneGeom ? zoneGeom : parseGeometry(zone.map_geometry);
      if (!geometry) return null;
      return {
        id: zone.id,
        label: `${localized(zone.name, locale)} (${dict.enums.zoneType[zone.type]})`,
        type: zone.type,
        geometry,
      };
    })
    .filter((item): item is MapZoneOverlay => item !== null);

  const standOverlays: MapStandOverlay[] = siteStands
    .map<MapStandOverlay | null>((stand) => {
      const geometry = editingStand?.id === stand.id && standGeom ? standGeom : parseGeometry(stand.map_geometry);
      if (!geometry) return null;
      const occ = occupancy[stand.id];
      const tone: MapStandOverlay["tone"] =
        occ?.status === "assigned" ? "occupied" : occ?.status === "suggested" ? "suggested" : "free";
      return {
        id: stand.id,
        number: stand.number,
        label: occ
          ? `Stand ${stand.number} · ${occ.company} (${stand.length_m} m)`
          : `Stand ${stand.number} (${stand.length_m} m)`,
        geometry,
        hasElectricity: stand.has_electricity,
        tone,
      };
    })
    .filter((item): item is MapStandOverlay => item !== null);

  const interactionMode: InteractionMode =
    editorMode === "zone-rect"
      ? "draw-rect"
      : editorMode === "zone-polygon"
        ? "draw-polygon"
        : editorMode === "stand"
          ? "pick-point"
          : "inspect";

  const draftRect: BoundsTuple | null = zoneGeom?.type === "rect" ? zoneGeom.bounds : null;
  const draftPolygon: LatLngTuple[] | null =
    editorMode === "zone-polygon"
      ? polygonDraft
      : zoneGeom?.type === "polygon"
        ? zoneGeom.points
        : null;
  const draftPoint: LatLngTuple | null =
    standGeom?.type === "point" ? [standGeom.lat, standGeom.lng] : null;

  function selectZoneForEdit(zone: Schemas["ZoneRead"]) {
    setSelectedId(zone.id);
    setEditingZone(zone);
    setZoneType(zone.type);
    const parsed = parseGeometry(zone.map_geometry);
    setZoneGeom(parsed);
    if (parsed?.type === "polygon") {
      polygon.reset(parsed.points);
      setEditorMode("zone-polygon");
    } else {
      polygon.reset();
      setEditorMode("zone-rect");
    }
  }

  function selectStandForEdit(stand: Schemas["StandRead"]) {
    setSelectedId(stand.id);
    setEditingStand(stand);
    setStandGeom(parseGeometry(stand.map_geometry));
    setEditorMode("stand");
  }

  function resetZoneForm() {
    setEditingZone(null);
    setZoneType("stands");
    setZoneGeom(null);
    polygon.reset();
  }

  function changeMode(mode: EditorMode) {
    setEditorMode(mode);
    polygon.deselect();
  }

  function resetStandForm() {
    setEditingStand(null);
    setStandGeom(null);
  }

  const zoneTypeOptions = zoneTypes.map((value) => ({ value, label: dict.enums.zoneType[value] }));
  const zoneSelectOptions = siteZones.map((zone) => ({
    value: zone.id,
    label: `${localized(zone.name, locale)} (${dict.enums.zoneType[zone.type]})`,
  }));

  return (
    <div className="space-y-8">
      {activeSite && <MetricLink site={activeSite.id} locale={locale} />}
      {sites.length > 1 && (
        <div role="group" aria-label={t.selectSite} className="flex flex-wrap gap-3">
          {sites.map((site) => (
            <Button
              key={site.id}
              type="button"
              variant={site.id === activeSite?.id ? "primary" : "secondary"}
              onClick={() => {
                setActiveSiteId(site.id);
                resetZoneForm();
                resetStandForm();
              }}
            >
              {site.name}
            </Button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        <div role="group" aria-label={t.mapModeLabel} className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant={editorMode === "inspect" ? "primary" : "secondary"}
            onClick={() => changeMode("inspect")}
          >
            {t.mapModeInspect}
          </Button>
          <Button
            type="button"
            variant={editorMode === "zone-polygon" ? "primary" : "secondary"}
            onClick={() => changeMode("zone-polygon")}
          >
            {t.mapModeDrawPolygon}
          </Button>
          <Button
            type="button"
            variant={editorMode === "zone-rect" ? "primary" : "secondary"}
            onClick={() => changeMode("zone-rect")}
          >
            {t.mapModeDrawZone}
          </Button>
          <Button
            type="button"
            variant={editorMode === "stand" ? "primary" : "secondary"}
            onClick={() => changeMode("stand")}
          >
            {t.mapModePlaceStand}
          </Button>
        </div>

        <p aria-live="polite" className="text-base font-medium text-text-dark">
          {editorMode === "zone-rect" && (zoneGeom ? t.mapGeometrySet : t.mapDrawHintFirst)}
          {editorMode === "zone-polygon" &&
            (polygon.selectedVertex !== null
              ? fill(t.mapVertexSelected, { index: polygon.selectedVertex + 1 })
              : polygonDraft.length >= 3
                ? t.mapPolygonEditHint
                : fill(t.mapDrawPolygonHint, { count: polygonDraft.length }))}
          {editorMode === "stand" && (standGeom ? t.mapGeometrySet : t.mapPlaceStandHint)}
          {editorMode === "inspect" && t.mapDragHint}
        </p>

        <OsmCanvas
          ariaLabel={t.mapEditorTitle}
          center={mapCenter}
          zoom={17}
          heightClass="h-[28rem]"
          fitToContent
          sites={
            siteLat !== null && siteLng !== null && activeSite
              ? [{ id: activeSite.id, label: activeSite.name, position: [siteLat, siteLng] }]
              : []
          }
          zones={zoneOverlays}
          stands={standOverlays}
          selectedId={selectedId}
          mode={interactionMode}
          draftRect={editorMode === "zone-rect" ? draftRect : null}
          draftPolygon={draftPolygon}
          selectedVertex={polygon.selectedVertex}
          vertexLabelTemplate={t.mapVertexLabel}
          draftPoint={editorMode === "stand" ? draftPoint : null}
          onSelectZone={(id, moved) => {
            const found = siteZones.find((z) => z.id === id);
            if (found) selectZoneForEdit(moved ? { ...found, map_geometry: moved } : found);
          }}
          onSelectStand={(id, moved) => {
            const found = siteStands.find((s) => s.id === id);
            if (found) selectStandForEdit(moved ? { ...found, map_geometry: moved } : found);
          }}
          onDrawRect={(bounds) => {
            polygon.reset();
            setZoneGeom({ type: "rect", bounds });
          }}
          onAddPolygonPoint={polygon.clickAt}
          onSelectVertex={polygon.selectVertex}
          onMoveVertex={polygon.moveVertex}
          onPickPoint={([lat, lng]) => setStandGeom({ type: "point", lat, lng })}
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <CrudForm
          key={editingZone?.id ?? `new-zone-${activeSite?.id}`}
          action={editingZone ? onUpdateZone.bind(null, editingZone.id) : onCreateZone.bind(null, activeSite.id)}
          labels={{
            type: t.zoneTypeField,
            name_fr: t.zoneNameFr,
            name_it: t.zoneNameIt,
            capacity: t.zoneCapacity,
            parking_spots: t.zoneParkingSpots,
          }}
          errors={errors}
          errorTitle={common.errorSummary}
          submitLabel={editingZone ? common.save : t.addZone}
          pendingLabel={common.sending}
          doneMessage={t.zoneSaved}
          extraActions={
            editingZone && (
              <Button type="button" variant="secondary" onClick={resetZoneForm}>
                {t.cancel}
              </Button>
            )
          }
        >
          {(field) => (
            <Fieldset legend={editingZone ? t.editZone : t.addZone}>
              <input type="hidden" name="map_geometry" value={zoneGeom ? JSON.stringify(zoneGeom) : ""} />
              <SelectField
                name="type"
                id="zone-type"
                label={t.zoneTypeField}
                options={zoneTypeOptions}
                value={zoneType}
                onChange={(event) => setZoneType(event.target.value as Schemas["ZoneType"])}
                error={field("type")}
              />
              <TextField
                name="name_fr"
                id="zone-name-fr"
                label={t.zoneNameFr}
                defaultValue={editingZone?.name.fr ?? ""}
                error={field("name_fr")}
              />
              <TextField
                name="name_it"
                id="zone-name-it"
                label={t.zoneNameIt}
                defaultValue={editingZone?.name.it ?? ""}
                optionalLabel={common.optional}
                error={field("name_it")}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField
                  name="capacity"
                  id="zone-capacity"
                  label={t.zoneCapacity}
                  type="number"
                  min={0}
                  defaultValue={editingZone?.capacity ?? ""}
                  optionalLabel={common.optional}
                  error={field("capacity")}
                />
                {zoneType === "parking" && (
                  <TextField
                    name="parking_spots"
                    id="zone-parking-spots"
                    label={t.zoneParkingSpots}
                    type="number"
                    min={0}
                    defaultValue={editingZone?.parking_spots ?? ""}
                    optionalLabel={common.optional}
                    error={field("parking_spots")}
                  />
                )}
              </div>
              {(zoneGeom || polygonDraft.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-secondary-light/60 p-3 text-base">
                  <span>{zoneGeom ? t.mapGeometrySet : fill(t.mapDrawPolygonHint, { count: polygonDraft.length })}</span>
                  <div className="flex flex-wrap gap-2">
                    {polygon.selectedVertex !== null && (
                      <Button type="button" variant="secondary" onClick={polygon.removeSelected}>
                        {t.mapDeleteVertex}
                      </Button>
                    )}
                    {polygonDraft.length > 0 && (
                      <Button type="button" variant="secondary" onClick={polygon.undo}>
                        {t.mapUndoPoint}
                      </Button>
                    )}
                    <Button type="button" variant="secondary" onClick={polygon.clear}>
                      {t.mapGeometryClear}
                    </Button>
                  </div>
                </div>
              )}
            </Fieldset>
          )}
        </CrudForm>

        {siteZones.length === 0 ? (
          <EmptyState message={t.noZones} />
        ) : (
          <CrudForm
            key={editingStand?.id ?? `new-stand-${activeSite?.id}`}
            action={editingStand ? onUpdateStand.bind(null, editingStand.id) : onCreateStand}
            labels={{
              zone_id: t.standZoneField,
              number: t.standNumber,
              length_m: t.standLength,
            }}
            errors={errors}
            errorTitle={common.errorSummary}
            submitLabel={editingStand ? common.save : t.addStand}
            pendingLabel={common.sending}
            doneMessage={t.standSaved}
            extraActions={
              editingStand && (
                <Button type="button" variant="secondary" onClick={resetStandForm}>
                  {t.cancel}
                </Button>
              )
            }
          >
            {(field) => (
              <Fieldset legend={editingStand ? t.editStand : t.addStand}>
                <input
                  type="hidden"
                  name="map_geometry"
                  value={standGeom ? JSON.stringify(standGeom) : ""}
                />
                {!editingStand && (
                  <SelectField
                    name="zone_id"
                    id="stand-zone-id"
                    label={t.standZoneField}
                    options={zoneSelectOptions}
                    defaultValue={siteZones[0]?.id}
                    error={field("zone_id")}
                  />
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    name="number"
                    id="stand-number"
                    label={t.standNumber}
                    defaultValue={editingStand?.number ?? ""}
                    error={field("number")}
                  />
                  <TextField
                    name="length_m"
                    id="stand-length"
                    label={t.standLength}
                    inputMode="decimal"
                    defaultValue={editingStand?.length_m ?? "3"}
                    error={field("length_m")}
                  />
                </div>
                <CheckboxField
                  name="has_electricity"
                  id="stand-electricity"
                  label={t.standElectricity}
                  defaultChecked={editingStand?.has_electricity ?? false}
                />
                {standGeom?.type === "point" && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-secondary-light/60 p-3 text-base">
                    <span>
                      GPS : {formatCoord(standGeom.lat)}, {formatCoord(standGeom.lng)}
                    </span>
                    <Button type="button" variant="secondary" onClick={() => setStandGeom(null)}>
                      {t.mapGeometryClear}
                    </Button>
                  </div>
                )}
              </Fieldset>
            )}
          </CrudForm>
        )}
      </div>

      <MapDirectory
        zones={siteZones}
        stands={siteStands}
        occupancy={occupancy}
        locale={locale}
        dict={dict}
        onSelectZone={selectZoneForEdit}
        onSelectStand={selectStandForEdit}
        onDeleteZone={onDeleteZone}
        onDeleteStand={onDeleteStand}
      />
    </div>
  );
}
