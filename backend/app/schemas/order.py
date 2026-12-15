from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.order import OrderStatus


class OrderItemProductSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str
    image_url: str


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    product: OrderItemProductSummary | None = None


class OrderUserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    full_name: str


class OrderCreate(BaseModel):
    whatsapp_number: str = Field(..., min_length=6, max_length=40)

    @field_validator("whatsapp_number")
    @classmethod
    def validate_whatsapp(cls, v: str) -> str:
        cleaned = v.strip()
        digits = "".join(ch for ch in cleaned if ch.isdigit())
        if len(digits) < 6:
            raise ValueError("El número de WhatsApp debe tener al menos 6 dígitos.")
        return cleaned


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    total_amount: Decimal
    whatsapp_number: str = ""
    payment_method: str = ""
    payment_receipt_filename: str | None = None
    payment_receipt_data: str | None = None
    status: OrderStatus
    created_at: datetime
    user: OrderUserSummary | None = None
    items: list[OrderItemOut]


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
