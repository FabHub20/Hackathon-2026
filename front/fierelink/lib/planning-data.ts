import "server-only";

import { api } from "./api/client";
import { allPages } from "./api/pages";
import type { Schemas } from "./api/types";
import { addDays } from "./fair-time";
import type { Locale } from "./i18n/config";
import { formatShortDate, formatTime, localized } from "./i18n/format";
import { expectData } from "./session";

type Headers = { Authorization: string };

/** Data shared by the volunteer and schedule screens of a fair, fetched with the organizer's session. */
export async function getFair(fairId: string, headers: Headers, locale: Locale) {
  return expectData(
    await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: fairId } } }),
    locale,
  );
}

export async function getMembers(organizationId: string, headers: Headers, locale: Locale) {
  return expectData(
    await api.GET("/api/v1/organizations/{organization_id}/members", {
      headers,
      params: { path: { organization_id: organizationId } },
    }),
    locale,
  );
}

export async function getSkills(organizationId: string, headers: Headers, locale: Locale) {
  return allPages(async (limit, offset) =>
    expectData(
      await api.GET("/api/v1/organizations/{parent_id}/skills", {
        headers,
        params: { path: { parent_id: organizationId }, query: { limit, offset } },
      }),
      locale,
    ),
  );
}

/** Every zone of the fair, with the name of its site to tell apart two "Parking" zones. */
export async function getZones(fairId: string, headers: Headers, locale: Locale) {
  const sites = await allPages(async (limit, offset) =>
    expectData(
      await api.GET("/api/v1/fairs/{parent_id}/sites", {
        headers,
        params: { path: { parent_id: fairId }, query: { limit, offset } },
      }),
      locale,
    ),
  );
  const zonesBySite = await Promise.all(
    sites.map(async (site) =>
      (
        await allPages(async (limit, offset) =>
          expectData(
            await api.GET("/api/v1/sites/{parent_id}/zones", {
              headers,
              params: { path: { parent_id: site.id }, query: { limit, offset } },
            }),
            locale,
          ),
        )
      ).map((zone) => ({ ...zone, siteName: site.name })),
    ),
  );
  return zonesBySite.flat();
}

export async function getProgramEvents(fairId: string, headers: Headers, locale: Locale) {
  const events = await allPages(async (limit, offset) =>
    expectData(
      await api.GET("/api/v1/fairs/{parent_id}/program-events", {
        headers,
        params: { path: { parent_id: fairId }, query: { limit, offset } },
      }),
      locale,
    ),
  );
  return events.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export async function getSchedule(fairId: string, headers: Headers, locale: Locale) {
  return expectData(
    await api.GET("/api/v1/fairs/{fair_id}/schedule", {
      headers,
      params: { path: { fair_id: fairId } },
    }),
    locale,
  );
}

/** Where a shift takes place: "Zone (site)" or the programme event, as one line. */
export function shiftPlace(shift: Schemas["ShiftPlan"], locale: Locale): string {
  const zone = shift.zone_name ? localized(shift.zone_name, locale) : "";
  const where = zone && shift.site_name ? `${zone} (${shift.site_name})` : zone || shift.site_name || "";
  const event = shift.program_event_title ? localized(shift.program_event_title, locale) : "";
  return [where, event].filter(Boolean).join(" · ");
}

/** Choices of the shift form, and the days it accepts: set-up before the fair, teardown after. */
export async function shiftFormChoices(
  fair: Schemas["FairRead"],
  headers: Headers,
  locale: Locale,
) {
  const [zones, events, skills, members] = await Promise.all([
    getZones(fair.id, headers, locale),
    getProgramEvents(fair.id, headers, locale),
    getSkills(fair.organization_id, headers, locale),
    getMembers(fair.organization_id, headers, locale),
  ]);
  return {
    window: {
      min: `${addDays(fair.start_date, -2)}T00:00`,
      max: `${addDays(fair.end_date, 1)}T23:59`,
    },
    zones: zones.map((zone) => ({
      value: zone.id,
      label: `${localized(zone.name, locale)} (${zone.siteName})`,
    })),
    events: events.map((event) => ({
      value: event.id,
      label: `${localized(event.title, locale)} (${formatShortDate(event.starts_at, locale)} ${formatTime(event.starts_at, locale)})`,
    })),
    skills: skills.map((skill) => ({ value: skill.id, label: localized(skill.label, locale) })),
    members: members.map((member) => ({
      value: member.user_id,
      label: member.phone ? `${member.full_name} (${member.phone})` : member.full_name,
    })),
  };
}
