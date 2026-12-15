"""Administration commands: python -m app.cli <command>."""

import argparse
import getpass
import sys
from pathlib import Path

from pydantic import ValidationError
from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import get_session_factory
from app.models import User
from app.schemas.organization import UserCreate
from app.services.demo_data import seed_demo
from app.services.exhibitor_import import import_exhibitors_from_xlsx
from app.services.privacy import purge_expired_personal_data
from app.services.shift_reminders import send_shift_reminders


def _read_password(from_stdin: bool) -> str:
    if from_stdin:
        return sys.stdin.readline().rstrip("\n")
    password = getpass.getpass("Password: ")
    if password != getpass.getpass("Repeat password: "):
        raise SystemExit("Passwords do not match.")
    return password


def create_admin(args: argparse.Namespace) -> None:
    try:
        body = UserCreate(
            email=args.email,
            full_name=args.full_name,
            password=_read_password(args.password_stdin),
            is_platform_admin=True,
        )
    except ValidationError as exc:
        # Never echo the values: the password would end up in the terminal or logs.
        problems = "; ".join(
            f"{'.'.join(map(str, error['loc']))}: {error['msg']}"
            for error in exc.errors(include_input=False, include_url=False)
        )
        raise SystemExit(f"Invalid input: {problems}") from exc
    with get_session_factory()() as db:
        if db.scalar(select(User.id).where(User.email == body.email)) is not None:
            raise SystemExit("A user with this email already exists.")
        db.add(
            User(
                **body.model_dump(exclude={"password"}), password_hash=hash_password(body.password)
            )
        )
        db.commit()
    print(f"Platform administrator created: {body.email}")


def seed(_: argparse.Namespace) -> None:
    with get_session_factory()() as db:
        created = seed_demo(db)
    print("Demo data created." if created else "Demo data already present: nothing changed.")


def purge(_: argparse.Namespace) -> None:
    with get_session_factory()() as db:
        report = purge_expired_personal_data(db)
    print(
        f"Bookings anonymized: {report.bookings_anonymized}. "
        f"Survey texts erased: {report.survey_texts_erased}."
    )


def remind_shifts(_: argparse.Namespace) -> None:
    with get_session_factory()() as db:
        report = send_shift_reminders(db)
    print(f"Shift reminders sent: {report.sent}.")


def import_exhibitors(args: argparse.Namespace) -> None:
    paths = [Path(raw) for raw in args.files]
    missing = [str(path) for path in paths if not path.is_file()]
    if missing:
        raise SystemExit(f"Files not found: {', '.join(missing)}")
    with get_session_factory()() as db:
        report = import_exhibitors_from_xlsx(
            db, paths, fair_slug=args.fair_slug, dry_run=args.dry_run
        )
    prefix = "[dry-run] " if args.dry_run else ""
    print(
        f"{prefix}Rows read: {report.rows_read}, created: {report.created}, "
        f"merged: {report.merged}, skipped: {report.skipped}, "
        f"registrations: {report.registrations_created}, "
        f"invalid SIRETs: {report.invalid_sirets}, malformed e-mails: {report.malformed_emails}."
    )


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(required=True)

    admin = commands.add_parser("create-admin", help="Create a platform administrator.")
    admin.add_argument("--email", required=True)
    admin.add_argument("--full-name", required=True)
    admin.add_argument(
        "--password-stdin", action="store_true", help="Read the password from standard input."
    )
    admin.set_defaults(handler=create_admin)

    commands.add_parser(
        "seed-demo", help="Load public reference data for the A Leva 2027 fair."
    ).set_defaults(handler=seed)
    commands.add_parser(
        "purge-personal-data", help="Apply the retention periods (run daily)."
    ).set_defaults(handler=purge)
    commands.add_parser(
        "send-shift-reminders",
        help="E-mail volunteers whose shift starts tomorrow (run daily, once each assignment).",
    ).set_defaults(handler=remind_shifts)

    importer = commands.add_parser(
        "import-exhibitors",
        help="Import legacy Excel exhibitor lists locally, merging duplicates by SIRET then name.",
    )
    importer.add_argument("files", nargs="+", help="Path(s) to .xlsx workbooks.")
    importer.add_argument(
        "--fair-slug",
        default=None,
        help="Optional fair slug to also create registrations for imported exhibitors.",
    )
    importer.add_argument(
        "--dry-run", action="store_true", help="Parse and merge without committing to the database."
    )
    importer.set_defaults(handler=import_exhibitors)

    args = parser.parse_args(argv)
    args.handler(args)


if __name__ == "__main__":
    main()
