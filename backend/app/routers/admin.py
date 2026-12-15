from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_db, require_admin
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.user import User
from app.routers.payments import sync_mercadopago_approved_orders
from app.schemas.order import OrderOut, OrderStatusUpdate
from app.schemas.product import ProductCreate, ProductOut, ProductUpdate
from app.schemas.user import UserOut

router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
    dependencies=[Depends(require_admin)],
)


@router.get("/products", response_model=list[ProductOut])
def admin_list_products(db: Session = Depends(get_db)) -> list[Product]:
    """List all products including deactivated ones for admin management."""
    return db.query(Product).order_by(Product.id.asc()).all()


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def admin_create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
) -> Product:
    """Create a new catalog product."""
    product = Product(**payload.model_dump(), is_active=True)
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.put("/products/{product_id}", response_model=ProductOut)
def admin_update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
) -> Product:
    """Update an existing product's fields."""
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(product, field, value)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}", response_model=ProductOut)
def admin_delete_product(
    product_id: int,
    db: Session = Depends(get_db),
) -> Product:
    """Soft-delete a product by setting is_active=False."""
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )
    product.is_active = False
    db.commit()
    db.refresh(product)
    return product


@router.get("/orders", response_model=list[OrderOut])
def admin_list_orders(db: Session = Depends(get_db)) -> list[Order]:
    """List all orders across all users."""
    sync_mercadopago_approved_orders(db)
    existing_ids = [row[0] for row in db.query(Order.id).order_by(Order.id.asc()).all()]
    if existing_ids != list(range(1, len(existing_ids) + 1)):
        _resequence_orders(db)
        db.commit()
    return (
        db.query(Order)
        .options(
            joinedload(Order.user),
            joinedload(Order.items).joinedload(OrderItem.product),
        )
        .order_by(Order.created_at.desc())
        .all()
    )


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
def admin_update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db),
) -> Order:
    """Update an order's fulfillment status."""
    order = (
        db.query(Order)
        .options(
            joinedload(Order.user),
            joinedload(Order.items).joinedload(OrderItem.product),
        )
        .filter(Order.id == order_id)
        .first()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )
    order.status = payload.status
    db.commit()
    db.refresh(order)
    return order


def _resequence_orders(db: Session) -> None:
    """Compact remaining order IDs to 1..N and reset the primary-key sequence."""
    remaining_ids = [
        row[0] for row in db.query(Order.id).order_by(Order.id.asc()).all()
    ]

    for new_id, old_id in enumerate(remaining_ids, start=1):
        if old_id == new_id:
            continue
        db.execute(
            text(
                """
                INSERT INTO orders (
                    id, user_id, total_amount, whatsapp_number,
                    payment_method, payment_receipt_filename, payment_receipt_data,
                    status, created_at
                )
                SELECT
                    :new_id, user_id, total_amount, whatsapp_number,
                    payment_method, payment_receipt_filename, payment_receipt_data,
                    status, created_at
                FROM orders
                WHERE id = :old_id
                """
            ),
            {"new_id": new_id, "old_id": old_id},
        )
        db.execute(
            text("UPDATE order_items SET order_id = :new_id WHERE order_id = :old_id"),
            {"new_id": new_id, "old_id": old_id},
        )
        db.execute(
            text("DELETE FROM orders WHERE id = :old_id"),
            {"old_id": old_id},
        )

    dialect = db.bind.dialect.name if db.bind is not None else ""
    max_id = len(remaining_ids)
    if dialect == "postgresql":
        if max_id > 0:
            db.execute(
                text(
                    "SELECT setval(pg_get_serial_sequence('orders', 'id'), :max_id, true)"
                ),
                {"max_id": max_id},
            )
        else:
            db.execute(
                text("SELECT setval(pg_get_serial_sequence('orders', 'id'), 1, false)")
            )
    elif dialect == "sqlite":
        try:
            db.execute(
                text("UPDATE sqlite_sequence SET seq = :max_id WHERE name = 'orders'"),
                {"max_id": max_id},
            )
        except Exception:
            pass


@router.delete("/orders")
def admin_delete_all_orders(db: Session = Depends(get_db)) -> dict[str, int]:
    """Delete all orders and order items from the database."""
    deleted_count = db.query(Order).count()
    db.query(OrderItem).delete(synchronize_session=False)
    db.query(Order).delete(synchronize_session=False)
    db.flush()
    _resequence_orders(db)
    db.commit()
    return {"deleted_orders": deleted_count}


@router.delete("/orders/{order_id}")
def admin_delete_order(order_id: int, db: Session = Depends(get_db)) -> dict[str, int]:
    """Delete a single order by ID and resequence remaining orders."""
    order = db.query(Order).filter(Order.id == order_id).first()
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )
    db.delete(order)
    db.flush()
    _resequence_orders(db)
    db.commit()
    return {"deleted_order_id": order_id}


@router.get("/users", response_model=list[UserOut])
def admin_list_users(db: Session = Depends(get_db)) -> list[User]:
    """List all registered users."""
    return db.query(User).order_by(User.id.asc()).all()
