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


def _create_user(db_session: Session, email: str, role: UserRole = UserRole.CUSTOMER) -> User:
    user = User(
        email=email,
        password_hash=hash_password("Pass1234!"),
        full_name=email.split("@")[0],
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def test_create_order_with_empty_cart_returns_400(
    client: TestClient, db_session: Session
) -> None:
    user = _create_user(db_session, "emptycart@tienda.com")
    res = client.post("/orders", json={"whatsapp_number": "1155550000"}, headers=_auth_header(user))
    assert res.status_code == 400


def test_orders_me_isolates_user_orders(
    client: TestClient, db_session: Session
) -> None:
    u1 = _create_user(db_session, "u1@tienda.com")
    u2 = _create_user(db_session, "u2@tienda.com")
    product = Product(
        name="SSD NVMe 1TB",
        description="PCIe 4.0",
        price=Decimal("85000.00"),
        stock=10,
        category="Almacenamiento",
        is_active=True,
    )
    db_session.add(product)
    db_session.commit()
    db_session.refresh(product)

    o1 = Order(
        user_id=u1.id,
        total_amount=Decimal("85000.00"),
        whatsapp_number="111",
        status=OrderStatus.PENDING,
    )
    o2 = Order(
        user_id=u2.id,
        total_amount=Decimal("170000.00"),
        whatsapp_number="222",
        status=OrderStatus.PAID,
    )
    db_session.add_all([o1, o2])
    db_session.commit()
    db_session.refresh(o1)
    db_session.refresh(o2)

    db_session.add_all([
        OrderItem(order_id=o1.id, product_id=product.id, quantity=1, unit_price=Decimal("85000.00")),
        OrderItem(order_id=o2.id, product_id=product.id, quantity=2, unit_price=Decimal("85000.00")),
    ])
    db_session.commit()

    res_u1 = client.get("/orders/me", headers=_auth_header(u1))
    assert res_u1.status_code == 200
    assert len(res_u1.json()) == 1
    assert res_u1.json()[0]["id"] == o1.id


def test_admin_update_order_status_and_list_users(
    client: TestClient, db_session: Session, admin_user: User
) -> None:
    customer = _create_user(db_session, "statususer@tienda.com")
    order = Order(
        user_id=customer.id,
        total_amount=Decimal("50000.00"),
        whatsapp_number="1144445555",
        status=OrderStatus.PENDING,
    )
    db_session.add(order)
    db_session.commit()
    db_session.refresh(order)

    # Customer forbidden on /admin/users
    assert client.get("/admin/users", headers=_auth_header(customer)).status_code == 403

    # Admin can list users
    users_res = client.get("/admin/users", headers=_auth_header(admin_user))
    assert users_res.status_code == 200
    assert any(u["email"] == "statususer@tienda.com" for u in users_res.json())

    # Admin updates order status
    patch_res = client.patch(
        f"/admin/orders/{order.id}/status",
        json={"status": "paid"},
        headers=_auth_header(admin_user),
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "paid"

    # Non-existent order returns 404
    missing_res = client.patch(
        "/admin/orders/99999/status",
        json={"status": "paid"},
        headers=_auth_header(admin_user),
    )
    assert missing_res.status_code == 404


def test_checkout_payment_transfer_and_missing_order(
    client: TestClient, db_session: Session
) -> None:
    user = _create_user(db_session, "payuser@tienda.com")
    order = Order(
        user_id=user.id,
        total_amount=Decimal("100000.00"),
        whatsapp_number="1133334444",
        status=OrderStatus.PENDING,
    )
    db_session.add(order)
    db_session.commit()
    db_session.refresh(order)

    res = client.post(
        "/payments/checkout",
        json={
            "order_id": order.id,
            "payment_method": "transfer",
            "installments": 1,
            "transfer_receipt_filename": "comprobante.png",
            "transfer_receipt_data": "data:image/png;base64,AAAA",
        },
        headers=_auth_header(user),
    )
    assert res.status_code == 200
    body = res.json()
    assert body["mode"] == "transfer"
    assert Decimal(body["total_charged"]) == Decimal("100000.00")
    assert body["transfer_alias"] == "SOBRA.MOLETA.ARQ"

    # Non-existent order returns 404
    res_404 = client.post(
        "/payments/checkout",
        json={"order_id": 99999, "payment_method": "transfer", "installments": 1},
        headers=_auth_header(user),
    )
    assert res_404.status_code == 404


def test_chat_kiny_responses_and_profanity_guardrail(client: TestClient) -> None:
    greet = client.post("/chat", json={"message": "hola"})
    assert greet.status_code == 200
    assert "Kiny" in greet.json()["reply"]

    pay = client.post("/chat", json={"message": "como puedo pagar con cuotas?"})
    assert pay.status_code == 200
    assert "Mercado Pago" in pay.json()["reply"]

    unsafe = client.post("/chat", json={"message": "sos una mierda"})
    assert unsafe.status_code == 200
    assert "buena onda" in unsafe.json()["reply"]
