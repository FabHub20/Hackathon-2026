import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardSection } from "@/components/dashboard/shell";
import { PaymentManager } from "@/components/payment/payment-manager";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import { paymentMethods, paymentStatuses } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import { type Dictionary, getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatShortDate, localized } from "@/lib/i18n/format";
import { recordTexts } from "@/lib/record-texts";
import { requireUser } from "@/lib/session";

import { deletePayment, recordPayment, updatePayment } from "../actions";

type Props = PageProps<"/[lang]/dashboard/organizations/[id]/payments">;
type Headers = { Authorization: string };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).payments.title };
}

/** Everything of the association that can be paid, worded for people: "Stand — Bois & Co (Festa)". */
async function payableLabels(organizationId: string, locale: Locale, headers: Headers, dict: Dictionary) {
  const t = dict.payments;
  const path = { parent_id: organizationId };
  const [fairs, exhibitors, sponsors, funders, applications] = await Promise.all([
    listAll(locale, (query) => api.GET("/api/v1/organizations/{parent_id}/fairs", { headers, params: { path, query } })),
    listAll(locale, (query) => api.GET("/api/v1/exhibitors", { headers, params: { query } })),
    listAll(locale, (query) => api.GET("/api/v1/organizations/{parent_id}/sponsors", { headers, params: { path, query } })),
    listAll(locale, (query) => api.GET("/api/v1/organizations/{parent_id}/funders", { headers, params: { path, query } })),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/grant-applications", { headers, params: { path, query } }),
    ),
  ]);
  const company = new Map(exhibitors.map((exhibitor) => [exhibitor.id, exhibitor.company_name]));
  const sponsorName = new Map(sponsors.map((sponsor) => [sponsor.id, sponsor.company_name]));
  const funderName = new Map(funders.map((funder) => [funder.id, funder.name]));
  const labels = new Map<string, string>();
  await Promise.all(
    fairs.map(async (fair) => {
      const fairName = localized(fair.name, locale);
      const fairPath = { parent_id: fair.id };
      const [registrations, sponsorships, bookings] = await Promise.all([
        listAll(locale, (query) => api.GET("/api/v1/fairs/{parent_id}/registrations", { headers, params: { path: fairPath, query } })),
        listAll(locale, (query) => api.GET("/api/v1/fairs/{parent_id}/sponsorships", { headers, params: { path: fairPath, query } })),
        listAll(locale, (query) => api.GET("/api/v1/fairs/{parent_id}/bookings", { headers, params: { path: fairPath, query } })),
      ]);
      for (const row of registrations) {
        labels.set(`registration:${row.id}`, fill(t.registrationLabel, { name: company.get(row.exhibitor_id) ?? "?", fair: fairName }));
      }
      for (const row of sponsorships) {
        labels.set(`sponsorship:${row.id}`, fill(t.sponsorshipLabel, { name: sponsorName.get(row.sponsor_id) ?? "?", fair: fairName }));
      }
      for (const row of bookings) {
        labels.set(
          `booking:${row.id}`,
          fill(t.bookingLabel, { count: row.quantity, date: formatShortDate(row.created_at, locale), fair: fairName }),
        );
      }
    }),
  );
  for (const application of applications) {
    labels.set(`grant:${application.id}`, fill(t.grantLabel, { name: funderName.get(application.funder_id) ?? "?" }));
  }
  return labels;
}

async function Payments({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.payments;
  const { headers } = await requireUser(locale);
  const [payments, labels] = await Promise.all([
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/payments", { headers, params: { path: { parent_id: id }, query } }),
    ),
    payableLabels(id, locale, headers, dict),
  ]);
  const rows = [...payments]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((payment) => ({
      ...payment,
      label: labels.get(`${payment.payable_type}:${payment.payable_id}`) ?? dict.enums.payableType[payment.payable_type],
      amountText: formatMoney(payment.amount, locale),
      receivedText: payment.received_at ? formatShortDate(payment.received_at, locale) : null,
    }));

  return (
    <DashboardSection id="payments" title={t.title} intro={t.intro}>
      <PaymentManager
        payments={rows}
        payables={[...labels.entries()]
          .map(([value, label]) => ({ value, label }))
          .sort((a, b) => a.label.localeCompare(b.label, locale))}
        methods={paymentMethods.map((value) => ({ value, label: dict.enums.paymentMethod[value] }))}
        statuses={paymentStatuses.map((value) => ({ value, label: dict.enums.paymentStatus[value] }))}
        onCreate={recordPayment.bind(null, id)}
        onUpdate={updatePayment}
        onDelete={deletePayment}
        labels={{
          payable: t.payable,
          payableHint: t.payableHint,
          amount: t.amount,
          method: t.method,
          status: t.status,
          reference: t.reference,
          referenceHint: t.referenceHint,
          receivedAt: t.receivedAt,
          cashedAt: t.cashedAt,
          optional: dict.common.optional,
        }}
        texts={recordTexts(dict, {
          empty: t.empty,
          add: t.add,
          editTitle: t.editTitle,
          saved: t.saved,
          deleted: t.deleted,
        })}
        errors={dict.errors}
      />
    </DashboardSection>
  );
}

export default async function PaymentsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Payments {...props} />
    </Suspense>
  );
}
