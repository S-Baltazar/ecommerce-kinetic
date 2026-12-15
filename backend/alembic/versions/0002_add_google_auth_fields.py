"""add google auth fields to users

Revision ID: 0002_add_google_auth_fields
Revises: 0001_init
Create Date: 2026-12-14

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_add_google_auth_fields"
down_revision: Union[str, None] = "0001_init"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.alter_column(
            "password_hash",
            existing_type=sa.String(length=255),
            nullable=True,
        )
        batch_op.add_column(
            sa.Column(
                "auth_provider",
                sa.String(length=50),
                server_default="local",
                nullable=False,
            )
        )
        batch_op.add_column(
            sa.Column("google_sub", sa.String(length=255), nullable=True)
        )
        batch_op.create_index(op.f("ix_users_google_sub"), ["google_sub"], unique=True)


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_index(op.f("ix_users_google_sub"))
        batch_op.drop_column("google_sub")
        batch_op.drop_column("auth_provider")
        batch_op.alter_column(
            "password_hash",
            existing_type=sa.String(length=255),
            nullable=False,
        )
