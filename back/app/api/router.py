from fastapi import APIRouter

from app.api.crud import build_router
from app.api.resources import RESOURCES
from app.api.routes import (
    admin,
    announcements,
    assistant,
    auth,
    bookings,
    exhibitors,
    fairs,
    files,
    health,
    me,
    metric,
    organizations,
    payments,
    public_access,
    public_bookings,
    public_fairs,
    public_registrations,
    public_sponsorships,
    public_surveys,
    registrations,
    schedule,
    sponsorships,
    surveys,
    users,
    volunteers,
)

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(admin.router)
api_router.include_router(assistant.router)
api_router.include_router(organizations.router)
api_router.include_router(exhibitors.router)
api_router.include_router(registrations.router)
api_router.include_router(sponsorships.router)
api_router.include_router(bookings.router)
api_router.include_router(surveys.router)
api_router.include_router(fairs.router)
api_router.include_router(volunteers.router)
api_router.include_router(schedule.router)
api_router.include_router(me.router)
api_router.include_router(announcements.router)
api_router.include_router(files.router)
api_router.include_router(public_fairs.router)
api_router.include_router(public_registrations.router)
api_router.include_router(public_sponsorships.router)
api_router.include_router(public_bookings.router)
api_router.include_router(public_access.router)
api_router.include_router(public_surveys.router)
api_router.include_router(payments.router)
# Generic module CRUD last: the dedicated routes above take precedence on overlapping paths.
api_router.include_router(build_router(RESOURCES))
api_router.include_router(metric.router)
