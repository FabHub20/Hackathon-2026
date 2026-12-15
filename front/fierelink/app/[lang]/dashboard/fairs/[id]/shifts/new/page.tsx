import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection } from "@/components/dashboard/shell";
import { ShiftForm } from "@/components/volunteers/shift-form";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { getFair, shiftFormChoices } from "@/lib/planning-data";
import { requireUser } from "@/lib/session";

import { createShift } from "../actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/shifts/new">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.shiftFormTitle };
}

async function NewShift({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const fair = await getFair(id, headers, locale);
  const choices = await shiftFormChoices(fair, headers, locale);

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/shifts`}>{t.backToShifts}</BackLink>
      <DashboardSection id="new-shift" title={t.shiftFormTitle} intro={t.shiftFormIntro}>
        <ShiftForm
          action={createShift.bind(null, id, locale)}
          {...choices}
          submitLabel={t.createShift}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </DashboardSection>
    </>
  );
}

export default async function NewShiftPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <NewShift {...props} />
    </Suspense>
  );
}
