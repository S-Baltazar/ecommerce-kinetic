import json
import urllib.error
import urllib.request
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.dependencies import get_current_user, get_db
from app.models.order import Order, OrderItem, OrderStatus
from app.models.user import User

router = APIRouter(prefix="/payments", tags=["Payments"])


class CheckoutPaymentRequest(BaseModel):
    order_id: int
    payment_method: Literal["mercadopago", "card", "transfer"]
    installments: int = Field(default=1, ge=1, le=12)
    card_last4: str | None = Field(default=None, max_length=4)
    card_brand: str | None = Field(default=None, max_length=32)
    transfer_receipt_filename: str | None = Field(default=None, max_length=255)
    transfer_receipt_data: str | None = Field(default=None, max_length=8_000_000)
    transfer_receipt_filename: str | None = Field(default=None, max_length=255)
    transfer_receipt_data: str | None = Field(default=None, max_length=6_000_000)


class CheckoutPaymentResponse(BaseModel):
    mode: str
    order_id: int
    order_status: str
    payment_method: str
    installments: int
    total_charged: Decimal
    installment_amount: Decimal
    checkout_url: str | None = None
    preference_id: str | None = None
    transfer_alias: str | None = None
    message: str


class ConfirmPaymentRequest(BaseModel):
    order_id: int
    payment_status: str
    payment_id: str | None = None


def sync_mercadopago_approved_orders(db: Session) -> list[int]:
    """Query Mercado Pago approved payments and mark matching pending orders as paid."""
    token = settings.MERCADOPAGO_ACCESS_TOKEN.strip()
    if not token:
        return []

    req = urllib.request.Request(
        "https://api.mercadopago.com/v1/payments/search?status=approved&sort=date_created&criteria=desc&limit=50",
        headers={"Authorization": f"Bearer {token}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except Exception:
        return []

    approved_order_ids: set[int] = set()
    for p in data.get("results", []):
        if p.get("status") != "approved":
            continue
        ext_ref = p.get("external_reference")
        if ext_ref and str(ext_ref).isdigit():
            approved_order_ids.add(int(ext_ref))

    if not approved_order_ids:
        return []

    pending_orders = (
        db.query(Order)
        .filter(Order.id.in_(approved_order_ids), Order.status == OrderStatus.PENDING)
        .all()
    )
    updated_ids: list[int] = []
    for order in pending_orders:
        order.status = OrderStatus.PAID
        updated_ids.append(order.id)

    if updated_ids:
        db.commit()
    return updated_ids


@router.post("/checkout", response_model=CheckoutPaymentResponse)
def process_checkout_payment(
    payload: CheckoutPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CheckoutPaymentResponse:
    """Process order payment via Mercado Pago Checkout Pro, Credit/Debit Card installments, or Bank Transfer."""
    order = (
        db.query(Order)
        .options(joinedload(Order.items).joinedload(OrderItem.product))
        .filter(Order.id == payload.order_id, Order.user_id == current_user.id)
        .first()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    base_total = Decimal(order.total_amount).quantize(Decimal("0.01"))
    order.payment_method = payload.payment_method
    # Transfer keeps the special transfer price; card/Mercado Pago uses list price (+12%) for installments
    if payload.payment_method == "transfer":
        order.status = OrderStatus.PENDING
        if payload.transfer_receipt_data:
            allowed_prefixes = ("data:image/", "data:application/pdf")
            if not payload.transfer_receipt_data.startswith(allowed_prefixes):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="El comprobante debe ser una imagen (PNG/JPG/WEBP) o PDF válido.",
                )
            order.payment_receipt_data = payload.transfer_receipt_data
            order.payment_receipt_filename = (payload.transfer_receipt_filename or "comprobante").strip()
        db.commit()
        return CheckoutPaymentResponse(
            mode="transfer",
            order_id=order.id,
            order_status=order.status.value,
            payment_method="transfer",
            installments=1,
            total_charged=base_total,
            installment_amount=base_total,
            transfer_alias="SOBRA.MOLETA.ARQ",
            message="Orden en espera de aprobación. Tu comprobante fue enviado para validación (alias SOBRA.MOLETA.ARQ).",
        )

    list_total = (base_total * Decimal("1.12")).quantize(Decimal("0.01"))
    installment_amount = (list_total / Decimal(payload.installments)).quantize(Decimal("0.01"))

    if payload.payment_method == "mercadopago":
        token = settings.MERCADOPAGO_ACCESS_TOKEN.strip()
        if token:
            mp_items = [
                {
                    "id": str(item.product_id),
                    "title": item.product.name if item.product else f"Producto #{item.product_id}",
                    "quantity": item.quantity,
                    "unit_price": float((Decimal(item.unit_price) * Decimal("1.12")).quantize(Decimal("0.01"))),
                    "currency_id": "ARS",
                }
                for item in order.items
            ]
            is_sandbox = token.startswith("TEST-")
            pref_body: dict = {
                "items": mp_items,
                "external_reference": str(order.id),
                "back_urls": {
                    "success": f"{settings.FRONTEND_URL}/cart?payment=approved&order_id={order.id}",
                    "failure": f"{settings.FRONTEND_URL}/cart?payment=failure&order_id={order.id}",
                    "pending": f"{settings.FRONTEND_URL}/cart?payment=pending&order_id={order.id}",
                },
                "payment_methods": {"installments": 12},
            }
            if settings.FRONTEND_URL.startswith("https://"):
                pref_body["auto_return"] = "approved"
            req = urllib.request.Request(
                "https://api.mercadopago.com/checkout/preferences",
                data=json.dumps(pref_body).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=10) as resp:
                    mp_data = json.loads(resp.read().decode("utf-8"))
                checkout_url = (
                    (mp_data.get("sandbox_init_point") or mp_data.get("init_point"))
                    if is_sandbox
                    else (mp_data.get("init_point") or mp_data.get("sandbox_init_point"))
                )
                return CheckoutPaymentResponse(
                    mode="mercadopago_sandbox" if is_sandbox else "mercadopago_live",
                    order_id=order.id,
                    order_status=order.status.value,
                    payment_method="mercadopago",
                    installments=payload.installments,
                    total_charged=list_total,
                    installment_amount=installment_amount,
                    checkout_url=checkout_url,
                    preference_id=mp_data.get("id"),
                    message="Preferencia de Mercado Pago generada. Redirigiendo a Checkout Pro...",
                )
            except urllib.error.HTTPError as exc:
                err_body = exc.read().decode("utf-8", errors="ignore")
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Error al conectar con Mercado Pago: {err_body or exc.reason}",
                )

        # Sandbox/demo mode when MERCADOPAGO_ACCESS_TOKEN is not configured
        order.status = OrderStatus.PAID
        db.commit()
        return CheckoutPaymentResponse(
            mode="mercadopago_sandbox",
            order_id=order.id,
            order_status=order.status.value,
            payment_method="mercadopago",
            installments=payload.installments,
            total_charged=list_total,
            installment_amount=installment_amount,
            message="Pago aprobado en modo Sandbox de Mercado Pago. Configura MERCADOPAGO_ACCESS_TOKEN para Checkout Pro en vivo.",
        )

    # Card payment (credit/debit with installments)
    order.status = OrderStatus.PAID
    db.commit()
    brand_label = payload.card_brand or "Tarjeta"
    last4_label = f" •••• {payload.card_last4}" if payload.card_last4 else ""
    return CheckoutPaymentResponse(
        mode="card",
        order_id=order.id,
        order_status=order.status.value,
        payment_method="card",
        installments=payload.installments,
        total_charged=list_total,
        installment_amount=installment_amount,
        message=f"Pago aprobado con {brand_label}{last4_label} en {payload.installments} cuota(s).",
    )


@router.post("/webhook")
async def mercadopago_webhook(request: Request, db: Session = Depends(get_db)) -> dict[str, str]:
    """Receive Mercado Pago payment notifications to mark orders as paid."""
    try:
        body = await request.json()
    except Exception:
        return {"status": "ignored"}

    external_ref = body.get("external_reference") or body.get("data", {}).get("external_reference")
    if external_ref and str(external_ref).isdigit():
        order = db.query(Order).filter(Order.id == int(external_ref)).first()
        if order:
            order.status = OrderStatus.PAID
            db.commit()
    return {"status": "ok"}


@router.post("/confirm")
def confirm_mercadopago_return(
    payload: ConfirmPaymentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, str | int]:
    """Confirm an order as paid when returning from Mercado Pago Checkout Pro."""
    order = (
        db.query(Order)
        .filter(Order.id == payload.order_id, Order.user_id == current_user.id)
        .first()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    is_approved = payload.payment_status.lower() == "approved"
    token = settings.MERCADOPAGO_ACCESS_TOKEN.strip()
    if payload.payment_id and token:
        req = urllib.request.Request(
            f"https://api.mercadopago.com/v1/payments/{payload.payment_id}",
            headers={"Authorization": f"Bearer {token}"},
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                mp_payment = json.loads(resp.read().decode("utf-8"))
                is_approved = mp_payment.get("status") == "approved"
        except Exception:
            pass

    if is_approved and order.status == OrderStatus.PENDING:
        order.status = OrderStatus.PAID
        db.commit()

    return {"order_id": order.id, "order_status": order.status.value}


@router.post("/sync")
def sync_payments_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, list[int]]:
    """Retroactively sync approved Mercado Pago payments into local order statuses."""
    updated = sync_mercadopago_approved_orders(db)
    return {"updated_order_ids": updated}
