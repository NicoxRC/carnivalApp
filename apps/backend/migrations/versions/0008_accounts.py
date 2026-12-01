"""Creates `accounts`: optional accounts for the public, apart from the team's `users`.

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-01 09:00:00.000000-05:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0008"
down_revision: str | Sequence[str] | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "accounts",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("phone", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("alert_minutes", sa.Integer(), nullable=True),
        sa.Column(
            "layers",
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{parade}'::text[]"),
            nullable=False,
        ),
        sa.Column("crowd", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("privacy_accepted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("phone ~ '^\\+[1-9][0-9]{7,14}$'", name=op.f("ck_accounts_phone_e164")),
        sa.CheckConstraint(
            "alert_minutes in (5, 10, 15)", name=op.f("ck_accounts_alert_minutes_valid")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_accounts")),
        sa.UniqueConstraint("phone", name=op.f("uq_accounts_phone")),
    )


def downgrade() -> None:
    op.drop_table("accounts")
