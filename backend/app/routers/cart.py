from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.dependencies import get_current_user, get_db
from app.models.cart import CartItem
from app.models.product import Product
from app.models.user import User
from app.schemas.cart import CartItemAdd, CartItemOut, CartItemUpdate, CartOut
from app.schemas.product import ProductOut

router = APIRouter(prefix="/cart", tags=["Cart"])


def _build_cart_response(user_id: int, db: Session) -> CartOut:
    """Load the user's cart items and compute subtotals and total using DB Decimal prices."""
    rows = (
        db.query(CartItem)
        .options(joinedload(CartItem.product))
        .filter(CartItem.user_id == user_id)
        .order_by(CartItem.id.asc())
        .all()
    )
    items: list[CartItemOut] = []
    total = Decimal("0.00")
    for row in rows:
        price = Decimal(row.product.price)
        subtotal = (price * row.quantity).quantize(Decimal("0.01"))
        total += subtotal
        items.append(
            CartItemOut(
                id=row.id,
                product_id=row.product_id,
                quantity=row.quantity,
                subtotal=subtotal,
                product=ProductOut.model_validate(row.product),
            )
        )
    return CartOut(items=items, total=total.quantize(Decimal("0.01")))


@router.get("", response_model=CartOut)
def get_cart(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    """Return the authenticated user's cart items and backend-calculated total."""
    return _build_cart_response(current_user.id, db)


@router.post("/items", response_model=CartOut)
def add_cart_item(
    payload: CartItemAdd,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    """Add a product to the cart (or increment quantity) while validating stock."""
    product = (
        db.query(Product)
        .filter(Product.id == payload.product_id, Product.is_active.is_(True))
        .first()
    )
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    existing = (
        db.query(CartItem)
        .filter(
            CartItem.user_id == current_user.id,
            CartItem.product_id == payload.product_id,
        )
        .first()
    )
    new_quantity = payload.quantity + (existing.quantity if existing else 0)

    if new_quantity > product.stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient stock for '{product.name}'. Available: {product.stock}",
        )

    if existing:
        existing.quantity = new_quantity
    else:
        db.add(
            CartItem(
                user_id=current_user.id,
                product_id=payload.product_id,
                quantity=new_quantity,
            )
        )
    db.commit()
    return _build_cart_response(current_user.id, db)


@router.patch("/items/{product_id}", response_model=CartOut)
def update_cart_item(
    product_id: int,
    payload: CartItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    """Update a cart item's quantity (removes item if quantity is 0) and validate stock."""
    item = (
        db.query(CartItem)
        .filter(
            CartItem.user_id == current_user.id,
            CartItem.product_id == product_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cart item not found",
        )

    if payload.quantity == 0:
        db.delete(item)
        db.commit()
        return _build_cart_response(current_user.id, db)

    product = db.get(Product, product_id)
    if product is None or not product.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )
    if payload.quantity > product.stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient stock for '{product.name}'. Available: {product.stock}",
        )

    item.quantity = payload.quantity
    db.commit()
    return _build_cart_response(current_user.id, db)


@router.delete("/items/{product_id}", response_model=CartOut)
def remove_cart_item(
    product_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    """Remove a specific product from the authenticated user's cart."""
    item = (
        db.query(CartItem)
        .filter(
            CartItem.user_id == current_user.id,
            CartItem.product_id == product_id,
        )
        .first()
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cart item not found",
        )
    db.delete(item)
    db.commit()
    return _build_cart_response(current_user.id, db)


@router.delete("", response_model=CartOut)
def clear_cart(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CartOut:
    """Empty the authenticated user's entire cart."""
    db.query(CartItem).filter(CartItem.user_id == current_user.id).delete()
    db.commit()
    return CartOut(items=[], total=Decimal("0.00"))
