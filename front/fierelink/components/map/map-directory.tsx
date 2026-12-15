"use client";

import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import type { StandOccupancy } from "@/components/map/map-editor";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

/** Keyboard-accessible list of zones and stands paired with the OpenStreetMap editor. */
export function MapDirectory({
  zones,
  stands,
  occupancy,
  locale,
  dict,
  onSelectZone,
  onSelectStand,
  onDeleteZone,
  onDeleteStand,
}: {
  zones: Schemas["ZoneRead"][];
  stands: Schemas["StandRead"][];
  occupancy: Record<string, StandOccupancy>;
  locale: Locale;
  dict: Dictionary;
  onSelectZone: (zone: Schemas["ZoneRead"]) => void;
  onSelectStand: (stand: Schemas["StandRead"]) => void;
  onDeleteZone: (zoneId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDeleteStand: (standId: string, state: ActionState, form: FormData) => Promise<ActionState>;
}) {
  const t = dict.dashboard;
  const common = dict.common;
  const errors: ErrorMessages = dict.errors;

  return (
    <section aria-labelledby="zones-directory" className="space-y-4">
      <h2 id="zones-directory" className="text-2xl font-bold text-text-dark">
        {t.zonesTitle} ({zones.length})
      </h2>
      {zones.length === 0 ? (
        <EmptyState message={t.noZones} />
      ) : (
        <ul className="space-y-4">
          {zones.map((zone) => {
            const zoneStands = stands.filter((s) => s.zone_id === zone.id);
            return (
              <li key={zone.id}>
                <DetailCard
                  title={localized(zone.name, locale)}
                  badge={<StatusBadge tone="primary">{dict.enums.zoneType[zone.type]}</StatusBadge>}
                  actions={
                    <>
                      <Button type="button" variant="secondary" onClick={() => onSelectZone(zone)}>
                        {t.edit}
                      </Button>
                      <ActionButton
                        action={onDeleteZone.bind(null, zone.id)}
                        label={t.delete}
                        pendingLabel={common.sending}
                        doneMessage={t.zoneDeleted}
                        errors={errors}
                        errorTitle={common.errorSummary}
                        variant="secondary"
                      />
                    </>
                  }
                >
                  <div className="space-y-4">
                    {(zone.capacity !== null || zone.parking_spots !== null) && (
                      <p className="text-base text-text-body">
                        {zone.capacity !== null && `${t.zoneCapacity} : ${zone.capacity}`}
                        {zone.capacity !== null && zone.parking_spots !== null && " · "}
                        {zone.parking_spots !== null && `${t.zoneParkingSpots} : ${zone.parking_spots}`}
                      </p>
                    )}
                    {zoneStands.length === 0 ? (
                      <p className="text-base text-text-body">{t.noStands}</p>
                    ) : (
                      <ul className="space-y-2">
                        {zoneStands.map((stand) => {
                          const occ = occupancy[stand.id];
                          return (
                            <li
                              key={stand.id}
                              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-secondary p-3"
                            >
                              <div className="space-y-1">
                                <p className="text-lg font-semibold text-text-dark">
                                  Stand {stand.number} · {stand.length_m} m
                                  {stand.has_electricity && ` · ${t.electricity}`}
                                </p>
                                {occ && (
                                  <p className="text-base text-text-body">
                                    {occ.company} ({dict.enums.standStatus[occ.status]})
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => onSelectStand(stand)}
                                >
                                  {t.edit}
                                </Button>
                                <ActionButton
                                  action={onDeleteStand.bind(null, stand.id)}
                                  label={t.delete}
                                  pendingLabel={common.sending}
                                  doneMessage={t.standDeleted}
                                  errors={errors}
                                  errorTitle={common.errorSummary}
                                  variant="secondary"
                                />
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </DetailCard>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
