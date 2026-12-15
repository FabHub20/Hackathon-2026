import { activityCategories, countries, legalIdTypes } from "./enums";
import { checked, choice, decimal, text } from "./form-data";

/** Exhibitor and stand fields shared by the registration form and the personal-link edit form. */
export function registrationFields(form: FormData) {
  return {
    contact_name: text(form, "contact_name") ?? "",
    phone: text(form, "phone"),
    legal_id_type: choice(form, "legal_id_type", legalIdTypes),
    legal_id: text(form, "legal_id"),
    activity_category: choice(form, "activity_category", activityCategories),
    activity_detail: text(form, "activity_detail"),
    address: text(form, "address"),
    postal_code: text(form, "postal_code"),
    city: text(form, "city"),
    country: choice(form, "country", countries),
    website: text(form, "website"),
    products: text(form, "products"),
    linear_meters: decimal(form, "linear_meters") ?? "",
    needs_gazebo: checked(form, "needs_gazebo"),
    needs_electricity: checked(form, "needs_electricity"),
    electricity_voltage: integer(form, "electricity_voltage"),
    does_demonstration: checked(form, "does_demonstration"),
    demonstration_description: text(form, "demonstration_description"),
  };
}

/** Whole number typed in a text box; anything else is left to the API to reject. */
function integer(form: FormData, name: string): number | undefined {
  const value = text(form, name);
  return value === undefined ? undefined : Number(value);
}
