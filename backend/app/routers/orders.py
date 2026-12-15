from decimal import Decimal

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import update
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_current_user, get_db
from app.models.cart import CartItem
from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import Product
from app.models.user import User
from app.routers.payments import sync_mercadopago_approved_orders
from app.schemas.order import OrderCreate, OrderOut

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate | None = Body(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Order:
    """Create an order atomically from the user's cart, deduct stock, and empty the cart."""
    try:
        cart_items = (
            db.query(CartItem)
            .filter(CartItem.user_id == current_user.id)
            .order_by(CartItem.id.asc())
            .all()
        )
        if not cart_items:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot place an order with an empty cart",
            )

        total_amount = Decimal("0.00")
        order_items_to_create: list[OrderItem] = []

        for cart_item in cart_items:
            product = (
                db.query(Product)
                .filter(Product.id == cart_item.product_id)
                .first()
            )
            if product is None or not product.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="One or more products in your cart are no longer available",
                )

            deduct_stmt = (
                update(Product)
                .where(
                    Product.id == cart_item.product_id,
                    Product.is_active.is_(True),
                    Product.stock >= cart_item.quantity,
                )
                .values(stock=Product.stock - cart_item.quantity)
            )
            res = db.execute(deduct_stmt)
            if res.rowcount != 1:
                db.refresh(product)
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Insufficient stock for '{product.name}'. "
                        f"Requested: {cart_item.quantity}, Available: {product.stock}"
                    ),
                )

            unit_price = Decimal(product.price).quantize(Decimal("0.01"))
            total_amount += (unit_price * cart_item.quantity).quantize(Decimal("0.01"))

            order_items_to_create.append(
                OrderItem(
                    product_id=product.id,
                    quantity=cart_item.quantity,
                    unit_price=unit_price,
                )
            )

        order = Order(
            user_id=current_user.id,
            total_amount=total_amount.quantize(Decimal("0.01")),
            whatsapp_number=payload.whatsapp_number if payload else "",
            status=OrderStatus.PENDING,
            items=order_items_to_create,
        )
        db.add(order)
        db.query(CartItem).filter(CartItem.user_id == current_user.id).delete()
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    return (
        db.query(Order)
        .options(joinedload(Order.items).joinedload(OrderItem.product))
        .filter(Order.id == order.id)
        .one()
    )


@router.get("/me", response_model=list[OrderOut])
def get_my_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Order]:
    """Return the authenticated user's purchase history with line items."""
    sync_mercadopago_approved_orders(db)
    return (
        db.query(Order)
        .options(joinedload(Order.items).joinedload(OrderItem.product))
        .filter(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
