import { Facts } from "@/components/facts";
import { PaymentPanel } from "@/components/payment/payment-panel";
import { api } from "@/lib/api/client";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatMoney } from "@/lib/i18n/format";

import { startPayment } from "./actions";
import { AccessTitle } from "./access-title";
import { NoLink } from "./no-link";

export async function BookingView({
  token,
  locale,
  dict,
}: {
  token: string;
  locale: Locale;
  dict: Dictionary;
}) {
  const { data: booking, response } = await api.GET("/api/v1/public/bookings/me", {
    params: { header: { "X-Access-Token": token } },
  });
  if (response.status === 404) return <NoLink kind="booking" locale={locale} dict={dict} expired />;
  if (!booking) throw new Error(`Booking request failed with status ${response.status}`);
  const t = dict.access;
  const facts: [string, string][] = [
    [t.bookingStatus, dict.enums.bookingStatus[booking.status]],
    [t.quantity, String(booking.quantity)],
    [t.amount, formatMoney(booking.amount, locale)],
  ];
  // The name is erased a few months after the fair.
  if (booking.full_name) facts.unshift([t.bookingName, booking.full_name]);
  return (
    <>
      <AccessTitle title={t.bookingTitle} fair={booking.fair} locale={locale} dict={dict} />
      <Facts items={facts} />
      <PaymentPanel
        payment={booking.payment}
        pay={startPayment.bind(null, "booking", locale)}
        locale={locale}
        dict={dict}
      />
    </>
  );
}
