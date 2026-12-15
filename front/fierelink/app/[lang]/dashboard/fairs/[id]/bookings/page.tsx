import type { Metadata } from "next";
import { Suspense } from "react";

import { FilterNav } from "@/components/dashboard/filter-nav";
import { PaymentForm } from "@/components/dashboard/payment-form";
import {
  type BadgeTone,
  DashboardSection,
  DetailCard,
  EmptyState,
  StatCard,
  StatGrid,
  StatusBadge,
} from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { buttonClass } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Schemas } from "@/lib/api/types";
import { bookingStatuses, receivedPaymentMethods } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatShortDate } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { cancelBooking, recordBookingPayment } from "./actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/bookings">;
type Status = Schemas["BookingStatus"];

const statusTone: Record<Status, BadgeTone> = { pending: "warning", paid: "success", cancelled: "danger" };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).bookings.title };
}

async function Bookings({ params, searchParams }: Props) {
  const [{ id }, query, locale, dict] = await Promise.all([params, searchParams, getLocale(), getDictionary()]);
  const t = dict.bookings;
  const { headers } = await requireUser(locale);
  const bookings = await allPages(async (limit, offset) =>
    expectData(
      await api.GET("/api/v1/fairs/{parent_id}/bookings", {
        headers,
        params: { path: { parent_id: id }, query: { limit, offset } },
      }),
      locale,
    ),
  );
  const newestFirst = [...bookings].reverse();
  const filter = bookingStatuses.find((status) => status === query.filter);
  const visible = filter ? newestFirst.filter((booking) => booking.status === filter) : newestFirst;
  const paid = bookings.filter((booking) => booking.status === "paid");
  const base = `/${locale}/dashboard/fairs/${id}/bookings`;
  const filterLabels: Record<Status, string> = {
    pending: t.filterPending,
    paid: t.filterPaid,
    cancelled: t.filterCancelled,
  };
  const methods = receivedPaymentMethods.map((value) => ({ value, label: dict.enums.paymentMethod[value] }));

  return (
    <>
      <DashboardSection
        id="bookings-summary"
        title={t.title}
        intro={t.intro}
        action={
          <a href={`/api/dashboard/fairs/${id}/bookings-export?locale=${locale}`} download className={buttonClass("secondary")}>
            {t.export}
          </a>
        }
      >
        <p className="mb-4 text-base">{t.exportHint}</p>
        <StatGrid>
          <StatCard label={t.statBookings} value={bookings.length} />
          <StatCard label={t.statTickets} value={paid.reduce((sum, booking) => sum + booking.quantity, 0)} tone="accent" />
          <StatCard
            label={t.statCashed}
            value={formatMoney(paid.reduce((sum, booking) => sum + Number(booking.amount), 0), locale)}
          />
          <StatCard
            label={t.statPending}
            value={bookings.filter((booking) => booking.status === "pending").length}
            tone="warning"
          />
        </StatGrid>
      </DashboardSection>

      <DashboardSection id="bookings-list" title={filter ? filterLabels[filter] : t.filterAll}>
        <FilterNav
          label={t.filterLabel}
          items={[
            { href: base, label: t.filterAll, count: bookings.length, active: !filter },
            ...bookingStatuses.map((status) => ({
              href: `${base}?filter=${status}`,
              label: filterLabels[status],
              count: bookings.filter((booking) => booking.status === status).length,
              active: status === filter,
            })),
          ]}
        />
        {visible.length === 0 ? (
          <EmptyState message={t.noBookings} />
        ) : (
          <ul className="space-y-4">
            {visible.map((booking) => {
              const name = booking.full_name ?? t.anonymous;
              return (
                <li key={booking.id}>
                  <DetailCard
                    title={name}
                    badge={<StatusBadge tone={statusTone[booking.status]}>{dict.enums.bookingStatus[booking.status]}</StatusBadge>}
                  >
                    <div className="space-y-4 text-lg">
                      <p>
                        {fill(t.tickets, { count: booking.quantity, amount: formatMoney(booking.amount, locale) })}
                        {" · "}
                        {fill(t.bookedOn, { date: formatShortDate(booking.created_at, locale) })}
                      </p>
                      {booking.email && (
                        <p>
                          <a href={`mailto:${booking.email}`} className="text-primary underline">
                            {booking.email}
                          </a>
                        </p>
                      )}
                      {booking.status === "pending" && (
                        <>
                          <h4 className="text-lg font-bold text-text-dark">{`${t.markPaidTitle} · ${name}`}</h4>
                          <PaymentForm
                            action={recordBookingPayment.bind(null, booking.id)}
                            idPrefix={`booking-${booking.id}`}
                            dueAmount={formatMoney(booking.amount, locale)}
                            methods={methods}
                            t={dict.payments}
                            common={dict.common}
                            errors={dict.errors}
                          />
                          <ActionButton
                            action={cancelBooking.bind(null, booking.id)}
                            label={`${t.cancel} · ${name}`}
                            pendingLabel={dict.common.sending}
                            doneMessage={t.cancelled}
                            errors={dict.errors}
                            errorTitle={dict.common.errorSummary}
                            variant="secondary"
                            removesItself
                          />
                        </>
                      )}
                    </div>
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )}
      </DashboardSection>
    </>
  );
}

export default async function FairBookingsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Bookings {...props} />
    </Suspense>
  );
}
