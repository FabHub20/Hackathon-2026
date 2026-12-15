import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";

type Fair = Schemas["PublicFairDetail"];

/** « Venir à la foire » signature rounded purple practical card matching the mockup. */
export function FairVenueBanner({ fair, dict }: { fair: Fair; dict: Dictionary }) {
  const parkingTotal = fair.zones.reduce((sum, z) => sum + (z.parking_spots ?? 0), 0);

  return (
    <section
      id="infos"
      aria-labelledby="inf"
      className="mt-[72px] grid grid-cols-1 gap-7 rounded-[28px] bg-primary p-7 text-white sm:grid-cols-2 sm:p-10 lg:grid-cols-4"
    >
      <div>
        <h2
          id="inf"
          className="disp m-0 text-[32px] font-extrabold leading-[1.05] text-white sm:text-[36px]"
        >
          {dict.fair.comeTitle}
        </h2>
        <p className="mt-2.5 text-[#F3E3C3]">{dict.fair.comeIntro}</p>
        {fair.sites.length > 0 && (
          <ul className="mt-3 space-y-1 text-base text-white/90">
            {fair.sites.map((site) => (
              <li key={site.id}>
                <strong className="text-secondary">{site.name}</strong>
                {site.address ? ` — ${site.address}` : ""}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="m-0 text-[20px] font-bold text-secondary">{dict.fair.comeCarTitle}</h3>
        <p className="mt-1.5 text-white/95">{dict.fair.comeCarBody}</p>
        {parkingTotal > 0 && (
          <p className="mt-2 inline-flex rounded-full bg-white/15 px-3 py-1 text-sm font-bold text-secondary">
            {fill(dict.fair.practicalParkingTotal, { count: parkingTotal })}
          </p>
        )}
      </div>

      <div>
        <h3 className="m-0 text-[20px] font-bold text-secondary">{dict.fair.comeOnSiteTitle}</h3>
        <p className="mt-1.5 text-white/95">{dict.fair.comeOnSiteBody}</p>
      </div>

      <div>
        <h3 className="m-0 text-[20px] font-bold text-secondary">{dict.fair.comeQuestionTitle}</h3>
        <p className="mt-1.5 text-white/95">
          {fill(dict.fair.comeQuestionBody, { org: fair.organization_name })}
        </p>
      </div>
    </section>
  );
}
