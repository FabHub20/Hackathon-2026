"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  type MapFairMarker,
  type MapSiteMarker,
  type MapStandOverlay,
  type MapZoneOverlay,
  OsmCanvas,
} from "@/components/map/osm-canvas";
import { PublicMapDetailCard } from "@/components/map/public-map-detail";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/fields";
import type { Schemas } from "@/lib/api/types";
import { activityCategories } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatTime, localized } from "@/lib/i18n/format";
import {
  DEFAULT_CORSICA_CENTER,
  type LatLngTuple,
  geometryCenter,
  parseCoordString,
  parseGeometry,
  zoneColors,
} from "@/lib/map-geometry";

type PublicFilter = "all" | "activities" | "services" | "exhibitors" | "partners";

/**
 * Two-column accessible OpenStreetMap fair map:
 * - Left sidebar: clickable list of activities, parkings/services, and stands/exhibitors
 * - Right canvas: delimited OpenStreetMap perimeter with zone polygons, pin markers, and stands
 */
export function PublicFairMap({
  currentFairSlug,
  allFairs = [],
  sites,
  zones,
  program,
  partners,
  locale,
  dict,
}: {
  currentFairSlug: string;
  allFairs?: Schemas["PublicFairSummary"][];
  sites: Schemas["PublicSite"][];
  zones: Schemas["PublicZone"][];
  program: Schemas["PublicProgramEvent"][];
  partners: Schemas["PublicPartner"][];
  locale: Locale;
  dict: Dictionary;
}) {
  const router = useRouter();
  const t = dict.fair;
  const mapPartners = partners.filter((p) => p.shown_on_map);

  const [activeSiteId, setActiveSiteId] = useState(sites[0]?.id ?? "");
  const [filter, setFilter] = useState<PublicFilter>("all");
  const [activityFilter, setActivityFilter] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusCenter, setFocusCenter] = useState<LatLngTuple | null>(null);

  const activeSite = sites.find((s) => s.id === activeSiteId) ?? sites[0];
  const siteZones = activeSite ? zones.filter((z) => z.site_id === activeSite.id) : zones;
  const siteZoneById = new Map(siteZones.map((z) => [z.id, z]));

  const siteEvents = program.filter((ev) => ev.zone_id && siteZoneById.has(ev.zone_id));
  const eventsByZone = new Map<string, Schemas["PublicProgramEvent"][]>();
  for (const ev of siteEvents) {
    if (!ev.zone_id) continue;
    const list = eventsByZone.get(ev.zone_id) ?? [];
    list.push(ev);
    eventsByZone.set(ev.zone_id, list);
  }

  const partnersByZone = new Map<string, Schemas["PublicPartner"][]>();
  const partnersByStand = new Map<string, Schemas["PublicPartner"][]>();
  for (const partner of mapPartners) {
    if (partner.zone_id) {
      const list = partnersByZone.get(partner.zone_id) ?? [];
      list.push(partner);
      partnersByZone.set(partner.zone_id, list);
    }
    if (partner.stand_id) {
      const list = partnersByStand.get(partner.stand_id) ?? [];
      list.push(partner);
      partnersByStand.set(partner.stand_id, list);
    }
  }

  const serviceZones = siteZones.filter((z) => z.type !== "stands");
  const allStands = siteZones.flatMap((zone) =>
    zone.stands.map((stand) => ({
      stand,
      zone,
      partners: partnersByStand.get(stand.id) ?? [],
    })),
  );

  const filteredStands = allStands.filter(({ stand, partners: standPartners }) => {
    if (filter === "services" || filter === "activities") return false;
    if (filter === "partners") return standPartners.length > 0;
    if (filter === "exhibitors") {
      if (!stand.exhibitor_name) return false;
      if (activityFilter && stand.exhibitor_activity !== activityFilter) return false;
      return true;
    }
    if (activityFilter && stand.exhibitor_activity !== activityFilter) return false;
    return true;
  });

  const filteredZones = siteZones.filter((zone) => {
    if (filter === "activities") return (eventsByZone.get(zone.id)?.length ?? 0) > 0;
    if (filter === "services") return zone.type !== "stands";
    if (filter === "partners") {
      return (
        (partnersByZone.get(zone.id)?.length ?? 0) > 0 ||
        zone.stands.some((s) => partnersByStand.has(s.id))
      );
    }
    if (filter === "exhibitors") return zone.type === "stands";
    return true;
  });

  const siteLat = parseCoordString(activeSite?.latitude);
  const siteLng = parseCoordString(activeSite?.longitude);
  const defaultCenter: LatLngTuple =
    siteLat !== null && siteLng !== null ? [siteLat, siteLng] : DEFAULT_CORSICA_CENTER;

  const zoneOverlays: MapZoneOverlay[] = filteredZones
    .map<MapZoneOverlay | null>((zone) => {
      const geometry = parseGeometry(zone.map_geometry);
      if (!geometry) return null;
      return {
        id: zone.id,
        label: `${localized(zone.name, locale)} (${dict.enums.zoneType[zone.type]})`,
        type: zone.type,
        geometry,
        standCount: zone.stands.length,
      };
    })
    .filter((item): item is MapZoneOverlay => item !== null);

  const siteMarkers: MapSiteMarker[] = sites
    .map<MapSiteMarker | null>((site) => {
      const lat = parseCoordString(site.latitude);
      const lng = parseCoordString(site.longitude);
      if (lat === null || lng === null) return null;
      const count = zones.filter((z) => z.site_id === site.id).length;
      return {
        id: site.id,
        label: site.name,
        subtitle: count > 0 ? `${count} zones` : undefined,
        position: [lat, lng],
      };
    })
    .filter((item): item is MapSiteMarker => item !== null);

  const fairMarkers: MapFairMarker[] = allFairs
    .map<MapFairMarker | null>((fair) => {
      const firstSite = fair.sites.find((s) => s.latitude && s.longitude);
      if (!firstSite) return null;
      const lat = parseCoordString(firstSite.latitude);
      const lng = parseCoordString(firstSite.longitude);
      if (lat === null || lng === null) return null;
      return {
        slug: fair.slug,
        label: localized(fair.name, locale),
        position: [lat, lng],
        isCurrent: fair.slug === currentFairSlug,
      };
    })
    .filter((item): item is MapFairMarker => item !== null);

  const standOverlays: MapStandOverlay[] = filteredStands
    .map<MapStandOverlay | null>(({ stand, partners: standPartners }) => {
      const geometry = parseGeometry(stand.map_geometry);
      if (!geometry) return null;
      const tone: MapStandOverlay["tone"] =
        standPartners.length > 0 ? "partner" : stand.exhibitor_name ? "occupied" : "free";
      const label = stand.exhibitor_name
        ? `Stand ${stand.number} · ${stand.exhibitor_name}`
        : `Stand ${stand.number} · ${t.mapStandFree}`;
      return {
        id: stand.id,
        number: stand.number,
        label,
        geometry,
        hasElectricity: stand.has_electricity,
        tone,
      };
    })
    .filter((item): item is MapStandOverlay => item !== null);

  const selectedStand = allStands.find((item) => item.stand.id === selectedId);
  const selectedZone = siteZones.find((z) => z.id === selectedId);

  function focusItem(id: string, rawGeometry: Record<string, unknown> | null | undefined) {
    setSelectedId(id);
    const parsed = parseGeometry(rawGeometry);
    if (parsed) setFocusCenter(geometryCenter(parsed));
  }

  return (
    <div className="space-y-6">
      <p className="text-lg text-text-body">{t.mapIntro}</p>

      {sites.length > 1 && (
        <div role="group" aria-label={t.places} className="flex flex-wrap gap-3">
          {sites.map((site) => (
            <Button
              key={site.id}
              type="button"
              variant={site.id === activeSite?.id ? "primary" : "secondary"}
              onClick={() => {
                setActiveSiteId(site.id);
                setSelectedId(null);
                setFocusCenter(null);
              }}
            >
              {site.name}
            </Button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <div role="group" aria-label={t.mapTitle} className="flex flex-wrap gap-3">
          {(
            [
              ["all", t.mapFilterAll],
              ...(siteEvents.length > 0 ? ([["activities", t.mapFilterActivities]] as const) : []),
              ["services", t.mapFilterServices],
              ["exhibitors", t.mapFilterExhibitors],
              ...(mapPartners.length > 0 ? ([["partners", t.mapFilterPartners]] as const) : []),
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              variant={filter === key ? "primary" : "secondary"}
              onClick={() => setFilter(key)}
            >
              {label}
            </Button>
          ))}
        </div>

        {(filter === "all" || filter === "exhibitors") && (
          <div className="min-w-60">
            <SelectField
              name="public_activity_filter"
              id="public-activity-filter"
              label={t.mapFilterActivity}
              optionalLabel={dict.common.optional}
              value={activityFilter}
              onChange={(event) => setActivityFilter(event.target.value)}
              options={[
                { value: "", label: t.mapAllActivities },
                ...activityCategories.map((cat) => ({
                  value: cat,
                  label: dict.enums.activity[cat],
                })),
              ]}
            />
          </div>
        )}
      </div>

      {/* Two-column layout: left directory of activities/zones/stands, right OSM map. */}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside
          aria-label={t.mapActivitiesList}
          className="space-y-6 rounded-xl border-2 border-secondary bg-bg-main p-4 lg:col-span-5 lg:max-h-[34rem] lg:overflow-y-auto"
        >
          {siteEvents.length > 0 && (filter === "all" || filter === "activities") && (
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-text-dark">
                {t.mapActivitiesList} ({siteEvents.length})
              </h3>
              <ul className="space-y-2">
                {siteEvents.map((ev) => {
                  const zone = ev.zone_id ? siteZoneById.get(ev.zone_id) : undefined;
                  const active = zone && selectedId === zone.id;
                  return (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => zone && focusItem(zone.id, zone.map_geometry)}
                        className={`w-full rounded-lg border-2 p-3 text-left transition-colors ${
                          active
                            ? "border-primary bg-secondary-light/70"
                            : "border-secondary hover:bg-secondary-light/40"
                        }`}
                      >
                        <p className="text-base font-bold text-text-dark">
                          {localized(ev.title, locale)}
                        </p>
                        <p className="text-sm text-text-body">
                          {dict.enums.programCategory[ev.category]} ·{" "}
                          {fill(t.time, {
                            start: formatTime(ev.starts_at, locale),
                            end: formatTime(ev.ends_at, locale),
                          })}
                          {zone && ` · ${localized(zone.name, locale)}`}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {serviceZones.length > 0 && (filter === "all" || filter === "services") && (
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-text-dark">
                {t.mapServicesList} ({serviceZones.length})
              </h3>
              <ul className="space-y-2">
                {serviceZones.map((zone) => {
                  const style = zoneColors[zone.type];
                  const active = selectedId === zone.id;
                  return (
                    <li key={zone.id}>
                      <button
                        type="button"
                        onClick={() => focusItem(zone.id, zone.map_geometry)}
                        className={`flex w-full items-start gap-3 rounded-lg border-2 p-3 text-left transition-colors ${
                          active
                            ? "border-primary bg-secondary-light/70"
                            : "border-secondary hover:bg-secondary-light/40"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: style.stroke }}
                          className="mt-0.5 inline-flex min-w-8 shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 text-xs font-bold text-white"
                        >
                          {style.short}
                        </span>
                        <span className="block">
                          <span className="block text-base font-bold text-text-dark">
                            {localized(zone.name, locale)}
                          </span>
                          <span className="block text-sm text-text-body">
                            {dict.enums.zoneType[zone.type]}
                            {zone.parking_spots !== null &&
                              ` · ${fill(t.mapParkingSpots, { count: zone.parking_spots })}`}
                            {zone.capacity !== null &&
                              ` · ${fill(t.mapCapacity, { count: zone.capacity })}`}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {filteredStands.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-text-dark">
                {t.mapStandsList} ({filteredStands.length})
              </h3>
              <ul className="space-y-2">
                {filteredStands.map(({ stand, zone, partners: standPartners }) => {
                  const active = selectedId === stand.id;
                  return (
                    <li key={stand.id}>
                      <button
                        type="button"
                        onClick={() => focusItem(stand.id, stand.map_geometry)}
                        className={`w-full rounded-lg border-2 p-3 text-left transition-colors ${
                          active
                            ? "border-primary bg-secondary-light/70"
                            : "border-secondary hover:bg-secondary-light/40"
                        }`}
                      >
                        <p className="text-base font-bold text-text-dark">
                          Stand {stand.number} · {stand.exhibitor_name ?? t.mapStandFree}
                        </p>
                        <p className="text-sm text-text-body">
                          {localized(zone.name, locale)}
                          {stand.exhibitor_activity &&
                            ` · ${dict.enums.activity[stand.exhibitor_activity]}`}
                        </p>
                        {standPartners.length > 0 && (
                          <p className="text-sm font-semibold text-primary">
                            {standPartners.map((p) => p.company_name).join(", ")}
                          </p>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </aside>

        <div className="space-y-4 lg:col-span-7">
          <OsmCanvas
            ariaLabel={t.mapTitle}
            center={focusCenter ?? defaultCenter}
            zoom={17}
            heightClass="h-[28rem] lg:h-[34rem]"
            fitToContent={!focusCenter}
            enableZoomLod
            zoomHintLabels={{
              fairs: t.mapZoomFairs,
              sites: t.mapZoomSites,
              zones: t.mapZoomZones,
              stands: t.mapZoomStands,
            }}
            fairs={fairMarkers}
            sites={siteMarkers}
            zones={zoneOverlays}
            stands={standOverlays}
            selectedId={selectedId}
            onSelectFair={(slug) => router.push(`/${locale}/fairs/${slug}`)}
            onSelectSite={(siteId) => {
              setActiveSiteId(siteId);
              setSelectedId(null);
              setFocusCenter(null);
            }}
            onSelectZone={(id) => setSelectedId(id)}
            onSelectStand={(id) => setSelectedId(id)}
          />

          <PublicMapDetailCard
            selectedStand={selectedStand}
            selectedZone={selectedZone}
            zoneEvents={selectedZone ? (eventsByZone.get(selectedZone.id) ?? []) : []}
            zonePartners={selectedZone ? (partnersByZone.get(selectedZone.id) ?? []) : []}
            locale={locale}
            dict={dict}
          />
        </div>
      </div>
    </div>
  );
}
