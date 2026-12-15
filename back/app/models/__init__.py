"""Importing this package registers every table on Base.metadata (needed by Alembic)."""

from app.models.communication import (
    Announcement,
    AnnouncementResponse,
    LocalOffer,
    VisitorBooking,
)
from app.models.exhibitor import (
    Exhibitor,
    ExhibitorQualityLabel,
    ExhibitorRegistration,
    RegistrationDocument,
)
from app.models.fair import Fair, FairPricing, ProgramEvent, Site, Stand, Zone
from app.models.grant import (
    Funder,
    GrantApplication,
    GrantApplicationDocument,
    GrantCall,
    OrganizationDocument,
)
from app.models.logistics import Order, OrderDocument, OrderLine, Supplier
from app.models.organization import DocumentType, Invitation, Membership, Organization, User
from app.models.payment import Payment
from app.models.sponsor import PartnershipOffer, Sponsor, Sponsorship
from app.models.survey import (
    Survey,
    SurveyAnswer,
    SurveyQuestion,
    SurveyQuestionOption,
    SurveyResponse,
    SurveyTemplate,
)
from app.models.volunteer import (
    Availability,
    Shift,
    ShiftAssignment,
    Skill,
    Task,
    VolunteerSkill,
)

__all__ = [
    "Announcement",
    "AnnouncementResponse",
    "Availability",
    "DocumentType",
    "Exhibitor",
    "ExhibitorQualityLabel",
    "ExhibitorRegistration",
    "Fair",
    "FairPricing",
    "Funder",
    "GrantApplication",
    "GrantApplicationDocument",
    "GrantCall",
    "Invitation",
    "LocalOffer",
    "Membership",
    "Order",
    "OrderDocument",
    "OrderLine",
    "Organization",
    "OrganizationDocument",
    "PartnershipOffer",
    "Payment",
    "ProgramEvent",
    "RegistrationDocument",
    "Shift",
    "ShiftAssignment",
    "Site",
    "Skill",
    "Sponsor",
    "Sponsorship",
    "Stand",
    "Supplier",
    "Survey",
    "SurveyAnswer",
    "SurveyQuestion",
    "SurveyQuestionOption",
    "SurveyResponse",
    "SurveyTemplate",
    "Task",
    "User",
    "VisitorBooking",
    "VolunteerSkill",
    "Zone",
]
