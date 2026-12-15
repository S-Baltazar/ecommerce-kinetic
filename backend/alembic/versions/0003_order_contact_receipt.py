"""add order contact and receipt fields

Revision ID: 0003_order_contact_receipt
Revises: 0002_add_google_auth_fields
Create Date: 2026-12-14

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_order_contact_receipt"
down_revision: Union[str, None] = "0002_add_google_auth_fields"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = {col["name"] for col in inspector.get_columns("orders")}

    with op.batch_alter_table("orders") as batch_op:
        if "whatsapp_number" not in existing:
            batch_op.add_column(
                sa.Column("whatsapp_number", sa.String(length=40), server_default="", nullable=False)
            )
        if "payment_method" not in existing:
            batch_op.add_column(
                sa.Column("payment_method", sa.String(length=32), server_default="", nullable=False)
            )
        if "payment_receipt_filename" not in existing:
            batch_op.add_column(
                sa.Column("payment_receipt_filename", sa.String(length=255), nullable=True)
            )
        if "payment_receipt_data" not in existing:
            batch_op.add_column(
                sa.Column("payment_receipt_data", sa.Text(), nullable=True)
            )


def downgrade() -> None:
    with op.batch_alter_table("orders") as batch_op:
        batch_op.drop_column("payment_receipt_data")
        batch_op.drop_column("payment_receipt_filename")
        batch_op.drop_column("payment_method")
        batch_op.drop_column("whatsapp_number")
