import { ActionButton } from "@/components/forms/action-button";
import { SectionTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatMoney } from "@/lib/i18n/format";

/** Online payment of a personal file: the pay button, or what has already been received. */
export function PaymentPanel({
  payment,
  pay,
  locale,
  dict,
}: {
  payment: Schemas["PublicPayment"];
  pay: (state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  dict: Dictionary;
}) {
  const t = dict.payment;
  if (!payment.paid && !payment.amount_due) return null;
  return (
    <section aria-labelledby="payment-title" className="mt-12">
      <SectionTitle id="payment-title">{t.title}</SectionTitle>
      {payment.paid ? (
        <Notice tone="success" title={t.paidTitle}>
          <p>{t.paidText}</p>
        </Notice>
      ) : payment.enabled && payment.amount_due ? (
        <div className="space-y-4">
          <p className="text-lg">{fill(t.due, { amount: formatMoney(payment.amount_due, locale) })}</p>
          <p id="payment-hint" className="text-lg">
            {t.secureHint}
          </p>
          <ActionButton
            action={pay}
            label={fill(t.payButton, { amount: formatMoney(payment.amount_due, locale) })}
            pendingLabel={t.redirecting}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
          />
        </div>
      ) : (
        <Notice>
          <p>{fill(t.offline, { amount: formatMoney(payment.amount_due ?? 0, locale) })}</p>
        </Notice>
      )}
    </section>
  );
}
