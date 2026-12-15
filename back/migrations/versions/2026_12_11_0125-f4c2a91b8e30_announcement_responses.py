"""announcement responses for volunteer push alerts

Revision ID: f4c2a91b8e30
Revises: da95022a0eb6
Create Date: 2026-12-11 01:25:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "f4c2a91b8e30"
down_revision: str | Sequence[str] | None = "da95022a0eb6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "announcement_responses",
        sa.Column("announcement_id", sa.UUID(), nullable=False),
        sa.Column("user_id", sa.UUID(), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "available",
                "unavailable",
                name="announcement_response_status",
                native_enum=False,
            ),
            nullable=False,
        ),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["announcement_id"],
            ["announcements.id"],
            name=op.f("fk_announcement_responses_announcement_id_announcements"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_announcement_responses_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_announcement_responses")),
        sa.UniqueConstraint("announcement_id", "user_id", name="uq_announcement_responses_user"),
    )
    op.create_index(
        op.f("ix_announcement_responses_announcement_id"),
        "announcement_responses",
        ["announcement_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_announcement_responses_user_id"),
        "announcement_responses",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f("ix_announcement_responses_user_id"), table_name="announcement_responses")
    op.drop_index(
        op.f("ix_announcement_responses_announcement_id"),
        table_name="announcement_responses",
    )
    op.drop_table("announcement_responses")
