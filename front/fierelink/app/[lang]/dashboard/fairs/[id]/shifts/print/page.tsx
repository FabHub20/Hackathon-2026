import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { PrintButton } from "@/components/volunteers/print-button";
import { timeRange } from "@/components/volunteers/shift-summary";
import { fairDay } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate, localized } from "@/lib/i18n/format";
import { getFair, getSchedule, shiftPlace } from "@/lib/planning-data";
import { requireUser } from "@/lib/session";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/shifts/print">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.printTitle };
}

/** One table per day, in black and white, with names, phones and empty places to fill by hand. */
async function PrintableSchedule({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const [fair, schedule] = await Promise.all([getFair(id, headers, locale), getSchedule(id, headers, locale)]);

  const days = new Map<string, typeof schedule.shifts>();
  const ordered = [...schedule.shifts].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  for (const shift of ordered) {
    const day = fairDay(shift.starts_at);
    days.set(day, [...(days.get(day) ?? []), shift]);
  }

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/shifts`}>{t.backToShifts}</BackLink>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-text-dark">
            {t.printTitle} · {localized(fair.name, locale)}
          </h2>
          <p className="mt-1 text-lg print:hidden">{t.printIntro}</p>
        </div>
        <PrintButton label={t.print} />
      </div>
      {days.size === 0 && <p className="text-lg">{t.noShifts}</p>}
      {[...days.entries()].map(([day, shifts]) => (
        <section key={day} aria-labelledby={`print-${day}`} className="mb-10 break-before-page first-of-type:break-before-auto">
          <h3 id={`print-${day}`} className="mb-3 text-xl font-bold text-text-dark">
            {formatDate(day, locale)}
          </h3>
          <div role="region" aria-labelledby={`print-${day}`} tabIndex={0} className="overflow-x-auto print:overflow-visible">
            <table className="w-full border-collapse text-left text-base">
              <caption className="sr-only">{`${t.printTitle} – ${formatDate(day, locale)}`}</caption>
              <thead>
                <tr className="border-b-2 border-text-dark">
                  <th scope="col" className="p-2">{t.when}</th>
                  <th scope="col" className="p-2">{t.shiftColumn}</th>
                  <th scope="col" className="p-2">{t.people}</th>
                  <th scope="col" className="p-2">{t.contactPerson}</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((shift) => {
                  const people = shift.assignments.filter(
                    (item) => item.status !== "declined" && item.status !== "no_show",
                  );
                  const place = shiftPlace(shift, locale);
                  return (
                    <tr key={shift.id} className="break-inside-avoid border-b border-text-body align-top">
                      <td className="p-2 whitespace-nowrap">{timeRange(shift, locale, t)}</td>
                      <th scope="row" className="p-2 font-semibold">
                        {localized(shift.title, locale)}
                        {place && <span className="block font-normal">{place}</span>}
                        {shift.required_skill_label && (
                          <span className="block font-normal">
                            {`${t.requiredSkill} : ${localized(shift.required_skill_label, locale)}`}
                          </span>
                        )}
                      </th>
                      <td className="p-2">
                        <ul>
                          {people.map((person) => (
                            <li key={person.id}>
                              {person.full_name}
                              {person.phone && ` · ${person.phone}`}
                            </li>
                          ))}
                          {Array.from({ length: shift.missing_count }, (_, index) => (
                            <li key={`missing-${index}`} className="font-semibold">
                              {`${t.printToFill} : ________________`}
                            </li>
                          ))}
                        </ul>
                        <span className="sr-only">
                          {fill(t.headcount, { active: shift.active_count, required: shift.required_count })}
                        </span>
                      </td>
                      <td className="p-2">
                        {shift.contact_name}
                        {shift.contact_phone && <span className="block">{shift.contact_phone}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}

export default async function PrintSchedulePage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <PrintableSchedule {...props} />
    </Suspense>
  );
}
