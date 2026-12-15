from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.order import Order, OrderItem, OrderStatus
from app.models.product import Product
from app.models.user import User, UserRole
from app.security import create_access_token, hash_password


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(user_id=user.id, role=user.role.value)
    return {"Authorization": f"Bearer {token}"}


def test_admin_orders_require_admin_role(client: TestClient, db_session: Session) -> None:
    customer = User(
        email="buyer@tienda.com",
        password_hash=hash_password("Buyer1234!"),
        full_name="Buyer User",
        role=UserRole.CUSTOMER,
        is_active=True,
    )
    db_session.add(customer)
    db_session.commit()
    db_session.refresh(customer)

    res = client.get("/admin/orders", headers=_auth_header(customer))
    assert res.status_code == 403


def test_admin_list_orders_includes_purchased_items_and_product_details(
    client: TestClient, db_session: Session, admin_user: User
) -> None:
    customer = User(
        email="cliente@tienda.com",
        password_hash=hash_password("Cliente1234!"),
        full_name="Cliente Test",
        role=UserRole.CUSTOMER,
        is_active=True,
    )
    product = Product(
        name="Teclado Mecánico K70",
        description="Teclado RGB switches red",
        price=Decimal("120000.00"),
        stock=15,
        category="Periféricos",
        image_url="https://example.com/k70.png",
        is_active=True,
    )
    db_session.add_all([customer, product])
    db_session.commit()
    db_session.refresh(customer)
    db_session.refresh(product)

    order = Order(
        user_id=customer.id,
        total_amount=Decimal("240000.00"),
        whatsapp_number="1155551234",
        payment_method="transfer",
        status=OrderStatus.PENDING,
    )
    db_session.add(order)
    db_session.commit()
    db_session.refresh(order)

    item = OrderItem(
        order_id=order.id,
        product_id=product.id,
        quantity=2,
        unit_price=Decimal("120000.00"),
    )
    db_session.add(item)
    db_session.commit()

    res = client.get("/admin/orders", headers=_auth_header(admin_user))
    assert res.status_code == 200
    data = res.json()
    assert len(data) == 1
    assert data[0]["user"]["email"] == "cliente@tienda.com"
    assert len(data[0]["items"]) == 1
    returned_item = data[0]["items"][0]
    assert returned_item["quantity"] == 2
    assert Decimal(returned_item["unit_price"]) == Decimal("120000.00")
    assert returned_item["product"]["name"] == "Teclado Mecánico K70"
    assert returned_item["product"]["category"] == "Periféricos"


def test_admin_delete_single_order_resequences_ids(
    client: TestClient, db_session: Session, admin_user: User
) -> None:
    customer = User(
        email="seq@tienda.com",
        password_hash=hash_password("Seq1234!"),
        full_name="Seq User",
        role=UserRole.CUSTOMER,
        is_active=True,
    )
    product = Product(
        name="Mouse Pro",
        description="Mouse inalámbrico",
        price=Decimal("50000.00"),
        stock=20,
        category="Periféricos",
        image_url="https://example.com/mouse.png",
        is_active=True,
    )
    db_session.add_all([customer, product])
    db_session.commit()
    db_session.refresh(customer)
    db_session.refresh(product)

    o1 = Order(
        user_id=customer.id,
        total_amount=Decimal("50000.00"),
        whatsapp_number="11111111",
        payment_method="mercadopago",
        status=OrderStatus.PAID,
    )
    o2 = Order(
        user_id=customer.id,
        total_amount=Decimal("100000.00"),
        whatsapp_number="22222222",
        payment_method="transfer",
        status=OrderStatus.PENDING,
    )
    db_session.add_all([o1, o2])
    db_session.commit()
    db_session.refresh(o1)
    db_session.refresh(o2)

    db_session.add_all([
        OrderItem(order_id=o1.id, product_id=product.id, quantity=1, unit_price=Decimal("50000.00")),
        OrderItem(order_id=o2.id, product_id=product.id, quantity=2, unit_price=Decimal("50000.00")),
    ])
    db_session.commit()

    del_res = client.delete(f"/admin/orders/{o1.id}", headers=_auth_header(admin_user))
    assert del_res.status_code == 200

    list_res = client.get("/admin/orders", headers=_auth_header(admin_user))
    assert list_res.status_code == 200
    orders = list_res.json()
    assert len(orders) == 1
    assert orders[0]["id"] == 1
    assert orders[0]["items"][0]["quantity"] == 2
