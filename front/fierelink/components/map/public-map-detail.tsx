import { StatusBadge } from "@/components/dashboard/shell";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatTime, localized } from "@/lib/i18n/format";

/** Says where the link leads: a social network page is not announced as a website. */
function websiteLabel(url: string, t: Dictionary["fair"]): string {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return t.mapStandWebsite;
  }
  if (host === "facebook.com" || host.endsWith(".facebook.com")) return t.mapStandFacebook;
  if (host === "instagram.com" || host.endsWith(".instagram.com")) return t.mapStandInstagram;
  return t.mapStandWebsite;
}

export function PublicMapDetailCard({
  selectedStand,
  selectedZone,
  zoneEvents,
  zonePartners,
  locale,
  dict,
}: {
  selectedStand?: {
    stand: Schemas["PublicStand"];
    zone: Schemas["PublicZone"];
    partners: Schemas["PublicPartner"][];
  };
  selectedZone?: Schemas["PublicZone"];
  zoneEvents: Schemas["PublicProgramEvent"][];
  zonePartners: Schemas["PublicPartner"][];
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.fair;
  return (
    <div aria-live="polite" className="min-h-4">
      {selectedStand && (
        <div className="rounded-xl border-2 border-primary bg-secondary-light/50 p-5">
          <p className="text-sm font-semibold uppercase text-primary">{t.mapSelected}</p>
          <h3 className="mt-1 text-xl font-bold text-text-dark">
            Stand {selectedStand.stand.number} ·{" "}
            {selectedStand.stand.exhibitor_name ?? t.mapStandFree}
          </h3>
          <p className="mt-1 text-lg text-text-body">
            {localized(selectedStand.zone.name, locale)} ·{" "}
            {fill(t.mapMeters, { meters: selectedStand.stand.length_m })}
            {selectedStand.stand.exhibitor_activity &&
              ` · ${dict.enums.activity[selectedStand.stand.exhibitor_activity]}`}
          </p>
          {selectedStand.stand.exhibitor_name && selectedStand.stand.exhibitor_website && (
            <p className="mt-2">
              <a
                href={selectedStand.stand.exhibitor_website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center font-semibold text-primary underline"
              >
                {fill(websiteLabel(selectedStand.stand.exhibitor_website, t), {
                  name: selectedStand.stand.exhibitor_name,
                })}
                <span className="sr-only"> {dict.common.newTab}</span>
              </a>
            </p>
          )}
          {selectedStand.partners.length > 0 && (
            <p className="mt-2 text-base font-semibold text-success">
              {t.mapPartnersOnMap} :{" "}
              {selectedStand.partners.map((p) => p.company_name).join(", ")}
            </p>
          )}
        </div>
      )}

      {selectedZone && (
        <div className="rounded-xl border-2 border-primary bg-secondary-light/50 p-5">
          <p className="text-sm font-semibold uppercase text-primary">{t.mapSelected}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-bold text-text-dark">
              {localized(selectedZone.name, locale)}
            </h3>
            <StatusBadge tone="primary">{dict.enums.zoneType[selectedZone.type]}</StatusBadge>
          </div>
          {(selectedZone.parking_spots !== null || selectedZone.capacity !== null) && (
            <p className="mt-2 text-lg text-text-body">
              {selectedZone.parking_spots !== null &&
                fill(t.mapParkingSpots, { count: selectedZone.parking_spots })}
              {selectedZone.parking_spots !== null && selectedZone.capacity !== null && " · "}
              {selectedZone.capacity !== null &&
                fill(t.mapCapacity, { count: selectedZone.capacity })}
            </p>
          )}
          {zoneEvents.length > 0 && (
            <div className="mt-3 space-y-1">
              <p className="text-base font-bold text-text-dark">{t.mapZoneActivities} :</p>
              <ul className="list-disc pl-6 text-base text-text-body">
                {zoneEvents.map((ev) => (
                  <li key={ev.id}>
                    <strong>{localized(ev.title, locale)}</strong> (
                    {fill(t.time, {
                      start: formatTime(ev.starts_at, locale),
                      end: formatTime(ev.ends_at, locale),
                    })}
                    )
                  </li>
                ))}
              </ul>
            </div>
          )}
          {zonePartners.length > 0 && (
            <p className="mt-2 text-base font-semibold text-success">
              {t.mapPartnersOnMap} : {zonePartners.map((p) => p.company_name).join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
