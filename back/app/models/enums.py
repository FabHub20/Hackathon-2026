"""Normalised status and category values shared by the models and the API schemas."""

from enum import StrEnum


class Locale(StrEnum):
    FR = "fr"
    IT = "it"
    CO = "co"


class LegalIdType(StrEnum):
    SIRET = "siret"
    PARTITA_IVA = "partita_iva"
    CODICE_FISCALE = "codice_fiscale"
    OTHER = "other"


class DocumentScope(StrEnum):
    EXHIBITOR = "exhibitor"
    ORGANIZATION = "organization"
    GRANT = "grant"


class FairStatus(StrEnum):
    DRAFT = "draft"
    REGISTRATIONS_OPEN = "registrations_open"
    REGISTRATIONS_CLOSED = "registrations_closed"
    LIVE = "live"
    ARCHIVED = "archived"


class ZoneType(StrEnum):
    STANDS = "stands"
    KITCHEN = "kitchen"
    BAR = "bar"
    STAGE = "stage"
    KIDS = "kids"
    PARKING = "parking"
    FIRST_AID = "first_aid"
    TOILETS = "toilets"
    RECEPTION = "reception"
    SECURITY = "security"


class ProgramCategory(StrEnum):
    CONCERT = "concert"
    DEMO = "demo"
    KIDS = "kids"
    MEAL = "meal"
    CEREMONY = "ceremony"
    OTHER = "other"


class ActivityCategory(StrEnum):
    FOOD = "food"
    WOOD_CRAFT = "wood_craft"
    MISC_CRAFT = "misc_craft"
    COSMETICS = "cosmetics"
    INSTITUTION = "institution"
    FORESTRY = "forestry"
    OTHER = "other"


class RegistrationStatus(StrEnum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    INCOMPLETE = "incomplete"
    TO_CALL_BACK = "to_call_back"
    COMPLETE = "complete"
    CONFIRMED = "confirmed"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class StandStatus(StrEnum):
    UNASSIGNED = "unassigned"
    SUGGESTED = "suggested"
    ASSIGNED = "assigned"


class ShiftAssignmentStatus(StrEnum):
    PROPOSED = "proposed"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    DONE = "done"
    NO_SHOW = "no_show"


class MemberRole(StrEnum):
    """Organizers run the association's fairs; volunteers only see and answer their own shifts."""

    ORGANIZER = "organizer"
    VOLUNTEER = "volunteer"


class TaskStatus(StrEnum):
    TODO = "todo"
    DOING = "doing"
    DONE = "done"


class LocalOfferType(StrEnum):
    ACCOMMODATION = "accommodation"
    RESTAURANT = "restaurant"
    ACTIVITY = "activity"


class AnnouncementAudience(StrEnum):
    PUBLIC = "public"
    ORGANIZERS = "organizers"


class AnnouncementResponseStatus(StrEnum):
    AVAILABLE = "available"
    UNAVAILABLE = "unavailable"


class BookingStatus(StrEnum):
    PENDING = "pending"
    PAID = "paid"
    CANCELLED = "cancelled"


class BookletFormat(StrEnum):
    QUARTER = "quarter"
    HALF = "half"
    FULL = "full"
    INSIDE_BACK_COVER = "inside_back_cover"
    BACK_COVER = "back_cover"


class SponsorshipType(StrEnum):
    BOOKLET_AD = "booklet_ad"
    DONATION = "donation"
    RAFFLE_PRIZE = "raffle_prize"
    IN_KIND = "in_kind"


class VisualStatus(StrEnum):
    SAME_AS_LAST_YEAR = "same_as_last_year"
    NEW_RECEIVED = "new_received"
    MISSING = "missing"


class SponsorshipStatus(StrEnum):
    REQUESTED = "requested"
    QUOTED = "quoted"
    ACCEPTED = "accepted"
    PAID = "paid"
    DISPLAYED = "displayed"
    DECLINED = "declined"


class SupplyCategory(StrEnum):
    DRINKS = "drinks"
    FOOD = "food"
    TENT_RENTAL = "tent_rental"
    TOILET_RENTAL = "toilet_rental"
    KIDS_ENTERTAINMENT = "kids_entertainment"
    SECURITY = "security"
    SOUND_LIGHT = "sound_light"
    OTHER = "other"


class OrderStatus(StrEnum):
    TO_ORDER = "to_order"
    ORDERED = "ordered"
    CONFIRMED = "confirmed"
    DELIVERED = "delivered"
    RETURNED = "returned"
    CANCELLED = "cancelled"


class OrderDocumentType(StrEnum):
    QUOTE = "quote"
    INVOICE = "invoice"
    DELIVERY_NOTE = "delivery_note"


class FunderType(StrEnum):
    PUBLIC = "public"
    PRIVATE = "private"
    EU = "eu"


class GrantApplicationStatus(StrEnum):
    TO_PREPARE = "to_prepare"
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    GRANTED = "granted"
    PARTIALLY_GRANTED = "partially_granted"
    REJECTED = "rejected"
    REPORT_DUE = "report_due"
    CLOSED = "closed"


class PayableType(StrEnum):
    REGISTRATION = "registration"
    SPONSORSHIP = "sponsorship"
    BOOKING = "booking"
    GRANT = "grant"


class PaymentMethod(StrEnum):
    KLARNA = "klarna"
    CHEQUE = "cheque"
    TRANSFER = "transfer"
    CASH = "cash"


class PaymentStatus(StrEnum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"
    REFUNDED = "refunded"


class SurveyStatus(StrEnum):
    DRAFT = "draft"
    OPEN = "open"
    CLOSED = "closed"


class QuestionType(StrEnum):
    SINGLE_CHOICE = "single_choice"
    MULTIPLE_CHOICE = "multiple_choice"
    SCALE_1_5 = "scale_1_5"
    NUMBER = "number"
    SHORT_TEXT = "short_text"


class StatKey(StrEnum):
    AGE_BRACKET = "age_bracket"
    DISCOVERY_CHANNEL = "discovery_channel"
    ORIGIN = "origin"
    GROUP_TYPE = "group_type"
    VISIT_COUNT = "visit_count"
    STAY = "stay"
    SATISFACTION = "satisfaction"
    NEXT_YEAR = "next_year"


class SurveyChannel(StrEnum):
    QR_CODE = "qr_code"
    LINK = "link"
    VOLUNTEER_TABLET = "volunteer_tablet"
