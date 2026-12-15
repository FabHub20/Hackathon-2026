import type { Schemas } from "./api/types";

// Choices offered in forms, in display order; the API schema keeps them in sync.
export const activityCategories = [
  "food",
  "wood_craft",
  "misc_craft",
  "cosmetics",
  "forestry",
  "institution",
  "other",
] as const satisfies readonly Schemas["ActivityCategory"][];

export const legalIdTypes = [
  "siret",
  "partita_iva",
  "codice_fiscale",
  "other",
] as const satisfies readonly Schemas["LegalIdType"][];

export const sponsorshipTypes = [
  "booklet_ad",
  "donation",
  "raffle_prize",
  "in_kind",
] as const satisfies readonly Schemas["SponsorshipType"][];

export const registrationStatuses = [
  "draft",
  "submitted",
  "incomplete",
  "to_call_back",
  "complete",
  "confirmed",
  "rejected",
  "cancelled",
] as const satisfies readonly Schemas["RegistrationStatus"][];

export const countries = ["FR", "IT"] as const;

export const fairStatuses = [
  "draft",
  "registrations_open",
  "registrations_closed",
  "live",
  "archived",
] as const satisfies readonly Schemas["FairStatus"][];

export const zoneTypes = [
  "stands",
  "kitchen",
  "bar",
  "stage",
  "kids",
  "parking",
  "first_aid",
  "toilets",
  "reception",
  "security",
] as const satisfies readonly Schemas["ZoneType"][];

export const standStatuses = [
  "unassigned",
  "suggested",
  "assigned",
] as const satisfies readonly Schemas["StandStatus"][];

export const shiftAssignmentStatuses = [
  "proposed",
  "accepted",
  "declined",
  "done",
  "no_show",
] as const satisfies readonly Schemas["ShiftAssignmentStatus"][];

export const memberRoles = ["volunteer", "organizer"] as const satisfies readonly Schemas["MemberRole"][];

export const taskStatuses = ["todo", "doing", "done"] as const satisfies readonly Schemas["TaskStatus"][];

export const surveyChannels = [
  "link",
  "qr_code",
  "volunteer_tablet",
] as const satisfies readonly Schemas["SurveyChannel"][];

export const supplyCategories = [
  "drinks",
  "food",
  "tent_rental",
  "toilet_rental",
  "kids_entertainment",
  "security",
  "sound_light",
  "other",
] as const satisfies readonly Schemas["SupplyCategory"][];

export const orderStatuses = [
  "to_order",
  "ordered",
  "confirmed",
  "delivered",
  "returned",
  "cancelled",
] as const satisfies readonly Schemas["OrderStatus"][];

export const orderDocumentTypes = [
  "quote",
  "invoice",
  "delivery_note",
] as const satisfies readonly Schemas["OrderDocumentType"][];

export const funderTypes = ["public", "private", "eu"] as const satisfies readonly Schemas["FunderType"][];

export const grantApplicationStatuses = [
  "to_prepare",
  "in_progress",
  "submitted",
  "granted",
  "partially_granted",
  "rejected",
  "report_due",
  "closed",
] as const satisfies readonly Schemas["GrantApplicationStatus"][];

export const documentScopes = [
  "exhibitor",
  "organization",
  "grant",
] as const satisfies readonly Schemas["DocumentScope"][];

export const paymentMethods = [
  "cheque",
  "transfer",
  "cash",
  "klarna",
] as const satisfies readonly Schemas["PaymentMethod"][];

export const paymentStatuses = [
  "pending",
  "paid",
  "failed",
  "refunded",
] as const satisfies readonly Schemas["PaymentStatus"][];

export const payableTypes = [
  "registration",
  "sponsorship",
  "booking",
  "grant",
] as const satisfies readonly Schemas["PayableType"][];

export const locales = ["fr", "it", "co"] as const satisfies readonly Schemas["Locale"][];

export const assistantTasks = [
  "announcement",
  "volunteer_call",
  "social_post",
  "grant_summary",
  "free",
] as const satisfies readonly Schemas["AssistantTask"][];

export const programCategories = [
  "concert",
  "demo",
  "kids",
  "meal",
  "ceremony",
  "other",
] as const satisfies readonly Schemas["ProgramCategory"][];

export const announcementAudiences = [
  "public",
  "organizers",
] as const satisfies readonly Schemas["AnnouncementAudience"][];

export const localOfferTypes = [
  "accommodation",
  "restaurant",
  "activity",
] as const satisfies readonly Schemas["LocalOfferType"][];

export const sponsorshipStatuses = [
  "requested",
  "quoted",
  "accepted",
  "paid",
  "displayed",
  "declined",
] as const satisfies readonly Schemas["SponsorshipStatus"][];

export const visualStatuses = [
  "missing",
  "new_received",
  "same_as_last_year",
] as const satisfies readonly Schemas["VisualStatus"][];

export const bookletFormats = [
  "quarter",
  "half",
  "full",
  "inside_back_cover",
  "back_cover",
] as const satisfies readonly Schemas["BookletFormat"][];

export const bookingStatuses = [
  "pending",
  "paid",
  "cancelled",
] as const satisfies readonly Schemas["BookingStatus"][];

// Klarna payments are recorded by the payment provider, never typed in by an organizer.
export const receivedPaymentMethods = [
  "cash",
  "cheque",
  "transfer",
] as const satisfies readonly Schemas["ReceivedPaymentCreate"]["method"][];

export const surveyStatuses = [
  "draft",
  "open",
  "closed",
] as const satisfies readonly Schemas["SurveyStatus"][];

export const questionTypes = [
  "single_choice",
  "multiple_choice",
  "scale_1_5",
  "number",
  "short_text",
] as const satisfies readonly Schemas["QuestionType"][];

export const statKeys = [
  "age_bracket",
  "discovery_channel",
  "origin",
  "group_type",
  "visit_count",
  "stay",
  "satisfaction",
  "next_year",
] as const satisfies readonly Schemas["StatKey"][];
