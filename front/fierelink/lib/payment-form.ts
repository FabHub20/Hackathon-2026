import { receivedPaymentMethods } from "./enums";
import { choice, decimal, text } from "./form-data";

/** Body of a payment received by hand, from the fields of PaymentForm. */
export function receivedPayment(form: FormData) {
  const method = choice(form, "method", receivedPaymentMethods);
  const errors: Record<string, string> = method ? {} : { method: "missing" };
  return {
    errors,
    body: {
      method: method ?? "cash",
      reference: text(form, "reference") ?? null,
      amount: decimal(form, "amount") ?? null,
    },
  };
}
