import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatNumber, localized } from "@/lib/i18n/format";

type ServiceType = "parking" | "reception" | "first_aid" | "security" | "toilets";

/** The order visitors look for things in when they arrive. */
const serviceOrder: ServiceType[] = ["parking", "reception", "first_aid", "security", "toilets"];

/**
 * Practical information for visitors, in plain text so it works without the map:
 * parking capacity, where the reception, first aid and security are, and how to get there.
 */
export function FairPracticalInfo({
  sites,
  zones,
  locale,
  dict,
  hasMap,
}: {
  sites: Schemas["PublicSite"][];
  zones: Schemas["PublicZone"][];
  locale: Locale;
  dict: Dictionary;
  hasMap: boolean;
}) {
  const t = dict.fair;
  const siteName = new Map(sites.map((site) => [site.id, site.name]));
  const services = serviceOrder
    .map((type) => ({ type, zones: zones.filter((zone) => zone.type === type) }))
    .filter((group) => group.zones.length > 0);
  const parkingSpots = zones
    .filter((zone) => zone.type === "parking")
    .reduce((sum, zone) => sum + (zone.parking_spots ?? 0), 0);
  const located = sites.filter((site) => site.latitude && site.longitude);
  if (services.length === 0 && located.length === 0) return null;

  return (
    <div className="space-y-6">
      {parkingSpots > 0 && (
        <p className="rounded-xl border-2 border-secondary bg-bg-main p-5 text-xl font-semibold text-text-dark">
          {fill(t.practicalParkingTotal, { count: formatNumber(parkingSpots, locale) })}
        </p>
      )}
      {services.length > 0 && (
        <dl className="grid gap-4 sm:grid-cols-2">
          {services.map((group) => (
            <div key={group.type} className="rounded-xl border-2 border-secondary p-4">
              <dt className="text-lg font-bold text-text-dark">{dict.enums.zoneType[group.type]}</dt>
              {group.zones.map((zone) => (
                <dd key={zone.id} className="mt-1 text-lg">
                  {localized(zone.name, locale)}
                  {sites.length > 1 && ` (${siteName.get(zone.site_id) ?? ""})`}
                  {zone.parking_spots !== null && ` · ${fill(t.mapParkingSpots, { count: zone.parking_spots })}`}
                  {zone.capacity !== null && ` · ${fill(t.mapCapacity, { count: zone.capacity })}`}
                </dd>
              ))}
            </div>
          ))}
        </dl>
      )}
      <ul className="flex flex-wrap gap-x-6 gap-y-3 text-lg">
        {hasMap && (
          <li>
            <a href="#fair-map" className="inline-flex min-h-12 items-center font-semibold text-primary underline">
              {t.practicalSeeMap}
            </a>
          </li>
        )}
        {located.map((site) => (
          <li key={site.id}>
            <a
              href={`https://www.openstreetmap.org/directions?to=${site.latitude}%2C${site.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center font-semibold text-primary underline"
            >
              {fill(t.practicalDirections, { name: site.name })}
              <span className="sr-only"> {dict.common.newTab}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
