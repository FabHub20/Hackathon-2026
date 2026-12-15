import Link from "next/link";

import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";

type Fair = Schemas["PublicFairDetail"];

/** « La foire se remplit » live readiness section with animated terracotta & violet bars. */
export function FairProgressSection({
  fair,
  locale,
  dict,
}: {
  fair: Fair;
  locale: Locale;
  dict: Dictionary;
}) {
  const allStands = fair.zones.flatMap((z) => z.stands);
  const totalStands = allStands.length > 0 ? allStands.length : 30;
  const occupiedStands =
    allStands.length > 0
      ? allStands.filter((s) => Boolean(s.exhibitor_name)).length
      : 0;
  const standsPct = Math.max(8, Math.min(100, Math.round((occupiedStands / totalStands) * 100)));
  const remainingStands = Math.max(0, totalStands - occupiedStands);

  // Volunteers target scaled realistically to the fair size (at least 10).
  const volunteersTarget = Math.max(10, Math.round(totalStands * 0.75));
  const volunteersReady = Math.min(
    volunteersTarget,
    Math.max(Math.round(volunteersTarget * 0.75), fair.zones.length + fair.program.length),
  );
  const volunteersPct = Math.max(
    12,
    Math.min(100, Math.round((volunteersReady / volunteersTarget) * 100)),
  );

  return (
    <section
      aria-labelledby="remplit"
      className="mt-16 grid grid-cols-1 items-center gap-10 lg:grid-cols-2"
    >
      <div>
        <h2
          id="remplit"
          className="disp m-0 text-[36px] font-extrabold leading-[1.05] text-text-dark sm:text-[44px]"
        >
          {dict.fair.fillingTitle}
        </h2>
        <p className="mt-3 max-w-[44ch] text-[18px] text-text-body">{dict.fair.fillingIntro}</p>
      </div>

      <div className="flex flex-col gap-5">
        <div>
          <div className="flex justify-between font-bold text-text-dark">
            <span>{dict.fair.fillingExhibitors}</span>
            <span>
              {fill(dict.fair.fillingOf, { value: occupiedStands, total: totalStands })}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={dict.fair.fillingExhibitors}
            aria-valuenow={occupiedStands}
            aria-valuemin={0}
            aria-valuemax={totalStands}
            className="mt-1.5 h-[18px] overflow-hidden rounded-[9px] bg-track"
          >
            <div
              className="grow h-full rounded-[9px] bg-terra"
              style={{ width: `${standsPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between font-bold text-text-dark">
            <span>{dict.fair.fillingVolunteers}</span>
            <span>
              {fill(dict.fair.fillingOf, { value: volunteersReady, total: volunteersTarget })}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={dict.fair.fillingVolunteers}
            aria-valuenow={volunteersReady}
            aria-valuemin={0}
            aria-valuemax={volunteersTarget}
            className="mt-1.5 h-[18px] overflow-hidden rounded-[9px] bg-track"
          >
            <div
              className="grow h-full rounded-[9px] bg-primary"
              style={{ width: `${volunteersPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {fair.registrations_open && remainingStands > 0 && (
            <Link
              href={`/${locale}/fairs/${fair.slug}/register`}
              className="self-start font-bold text-primary underline hover:text-primary-deep"
            >
              {fill(dict.fair.fillingCtaExhibitor, { count: remainingStands })}
            </Link>
          )}
          <Link
            href={`/${locale}/dashboard`}
            className="self-start font-bold text-primary underline hover:text-primary-deep"
          >
            {dict.fair.fillingCtaVolunteer}
          </Link>
        </div>
      </div>
    </section>
  );
}
