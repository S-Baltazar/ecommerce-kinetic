from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.user import User


def _auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    resp = client.post("/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_register_and_login_success(client: TestClient) -> None:
    reg_resp = client.post(
        "/auth/register",
        json={
            "email": "alice@example.com",
            "password": "Password123!",
            "full_name": "Alice Mercer",
        },
    )
    assert reg_resp.status_code == 201
    user_data = reg_resp.json()
    assert user_data["email"] == "alice@example.com"
    assert user_data["role"] == "customer"

    login_resp = client.post(
        "/auth/login",
        json={"email": "alice@example.com", "password": "Password123!"},
    )
    assert login_resp.status_code == 200
    token_data = login_resp.json()
    assert token_data["token_type"] == "bearer"
    assert "access_token" in token_data

    me_resp = client.get(
        "/auth/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "alice@example.com"
    assert me_resp.json()["role"] == "customer"


def test_customer_forbidden_on_admin_products(client: TestClient) -> None:
    client.post(
        "/auth/register",
        json={
            "email": "bob@example.com",
            "password": "Password123!",
            "full_name": "Bob Customer",
        },
    )
    headers = _auth_headers(client, "bob@example.com", "Password123!")

    resp = client.post(
        "/admin/products",
        headers=headers,
        json={
            "name": "Unauthorized Keyboard",
            "description": "Should fail",
            "price": "120.00",
            "stock": 5,
            "category": "Keyboards",
            "image_url": "",
        },
    )
    assert resp.status_code == 403


def test_insufficient_stock_on_cart_and_order_rollback(
    client: TestClient, db_session: Session, admin_user: User
) -> None:
    admin_headers = _auth_headers(client, admin_user.email, "Admin1234!")
    prod_resp = client.post(
        "/admin/products",
        headers=admin_headers,
        json={
            "name": "Limited DAC Amp",
            "description": "Low stock desktop DAC",
            "price": "249.50",
            "stock": 3,
            "category": "Audio",
            "image_url": "",
        },
    )
    assert prod_resp.status_code == 201
    product_id = prod_resp.json()["id"]

    client.post(
        "/auth/register",
        json={
            "email": "carol@example.com",
            "password": "Password123!",
            "full_name": "Carol Buyer",
        },
    )
    user_headers = _auth_headers(client, "carol@example.com", "Password123!")

    # Exceeding stock when adding to cart returns 400
    over_add = client.post(
        "/cart/items",
        headers=user_headers,
        json={"product_id": product_id, "quantity": 4},
    )
    assert over_add.status_code == 400

    # Adding valid quantity succeeds
    valid_add = client.post(
        "/cart/items",
        headers=user_headers,
        json={"product_id": product_id, "quantity": 3},
    )
    assert valid_add.status_code == 200
    assert Decimal(valid_add.json()["total"]) == Decimal("748.50")

    # Simulate another buyer reducing stock before checkout
    product = db_session.get(Product, product_id)
    assert product is not None
    product.stock = 1
    db_session.commit()

    # Order must fail with 400 and leave stock untouched at 1
    order_fail = client.post("/orders", headers=user_headers)
    assert order_fail.status_code == 400

    db_session.refresh(product)
    assert product.stock == 1


def test_order_deducts_stock_and_clears_cart(
    client: TestClient, db_session: Session, admin_user: User
) -> None:
    admin_headers = _auth_headers(client, admin_user.email, "Admin1234!")
    prod_resp = client.post(
        "/admin/products",
        headers=admin_headers,
        json={
            "name": "Mechanical Keycap Set",
            "description": "PBT double-shot keycaps",
            "price": "59.00",
            "stock": 10,
            "category": "Keyboards",
            "image_url": "",
        },
    )
    assert prod_resp.status_code == 201
    product_id = prod_resp.json()["id"]

    client.post(
        "/auth/register",
        json={
            "email": "dave@example.com",
            "password": "Password123!",
            "full_name": "Dave Shopper",
        },
    )
    user_headers = _auth_headers(client, "dave@example.com", "Password123!")

    add_resp = client.post(
        "/cart/items",
        headers=user_headers,
        json={"product_id": product_id, "quantity": 4},
    )
    assert add_resp.status_code == 200

    order_resp = client.post("/orders", headers=user_headers)
    assert order_resp.status_code == 201
    order_data = order_resp.json()
    assert Decimal(order_data["total_amount"]) == Decimal("236.00")
    assert order_data["status"] == "pending"
    assert len(order_data["items"]) == 1
    assert Decimal(order_data["items"][0]["unit_price"]) == Decimal("59.00")
    assert order_data["items"][0]["quantity"] == 4

    # Stock must be deducted from 10 to 6
    product = db_session.get(Product, product_id)
    assert product is not None
    db_session.refresh(product)
    assert product.stock == 6

    # Cart must be empty after order confirmation
    cart_resp = client.get("/cart", headers=user_headers)
    assert cart_resp.status_code == 200
    assert cart_resp.json()["items"] == []
    assert Decimal(cart_resp.json()["total"]) == Decimal("0.00")


def test_product_search_and_soft_delete(
    client: TestClient, admin_user: User
) -> None:
    admin_headers = _auth_headers(client, admin_user.email, "Admin1234!")
    p1 = client.post(
        "/admin/products",
        headers=admin_headers,
        json={
            "name": "Keychron V1",
            "description": "Compact keyboard",
            "price": "89.00",
            "stock": 5,
            "category": "Keyboards",
            "image_url": "",
        },
    ).json()

    search_resp = client.get("/products?q=keychron")
    assert search_resp.status_code == 200
    assert len(search_resp.json()) == 1

    del_resp = client.delete(f"/admin/products/{p1['id']}", headers=admin_headers)
    assert del_resp.status_code == 200
    assert del_resp.json()["is_active"] is False

    after_del = client.get("/products?q=keychron")
    assert after_del.status_code == 200
    assert after_del.json() == []



def test_transfer_receipt_whatsapp_and_admin_delete_all_orders(
    client: TestClient, admin_user: User
) -> None:
    admin_headers = _auth_headers(client, admin_user.email, "Admin1234!")
    reg = client.post(
        "/auth/register",
        json={
            "email": "buyer@example.com",
            "password": "User1234!",
            "full_name": "Buyer Test",
        },
    )
    assert reg.status_code == 201
    user_headers = _auth_headers(client, "buyer@example.com", "User1234!")

    product_resp = client.post(
        "/admin/products",
        headers=admin_headers,
        json={
            "name": "RTX 4070 Super",
            "description": "GPU",
            "price": "950000.00",
            "stock": 3,
            "category": "Placas de Video",
            "image_url": "",
        },
    )
    assert product_resp.status_code == 201
    product_id = product_resp.json()["id"]

    add_resp = client.post(
        "/cart/items",
        headers=user_headers,
        json={"product_id": product_id, "quantity": 1},
    )
    assert add_resp.status_code == 200

    order_resp = client.post(
        "/orders",
        headers=user_headers,
        json={"whatsapp_number": "+54 9 11 5555-1234"},
    )
    assert order_resp.status_code == 201
    order_id = order_resp.json()["id"]
    assert order_resp.json()["whatsapp_number"] == "+54 9 11 5555-1234"

    pay_resp = client.post(
        "/payments/checkout",
        headers=user_headers,
        json={
            "order_id": order_id,
            "payment_method": "transfer",
            "installments": 1,
            "transfer_receipt_filename": "comprobante.png",
            "transfer_receipt_data": "data:image/png;base64,iVBORw0KGgo=",
        },
    )
    assert pay_resp.status_code == 200
    assert pay_resp.json()["transfer_alias"] == "SOBRA.MOLETA.ARQ"

    admin_orders = client.get("/admin/orders", headers=admin_headers)
    assert admin_orders.status_code == 200
    assert len(admin_orders.json()) == 1
    assert admin_orders.json()[0]["whatsapp_number"] == "+54 9 11 5555-1234"
    assert admin_orders.json()[0]["payment_method"] == "transfer"
    assert admin_orders.json()[0]["payment_receipt_filename"] == "comprobante.png"
    assert admin_orders.json()[0]["payment_receipt_data"] == "data:image/png;base64,iVBORw0KGgo="

    del_resp = client.delete("/admin/orders", headers=admin_headers)
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted_orders"] == 1

    assert client.get("/admin/orders", headers=admin_headers).json() == []
    assert client.get("/orders/me", headers=user_headers).json() == []


def test_admin_delete_order_resequences_ids(
    client: TestClient, admin_user: User
) -> None:
    admin_headers = _auth_headers(client, admin_user.email, "Admin1234!")
    reg = client.post(
        "/auth/register",
        json={
            "email": "seq@example.com",
            "password": "User1234!",
            "full_name": "Seq Tester",
        },
    )
    assert reg.status_code == 201
    user_headers = _auth_headers(client, "seq@example.com", "User1234!")

    product_resp = client.post(
        "/admin/products",
        headers=admin_headers,
        json={
            "name": "Mouse Pad XL",
            "description": "Desk mat",
            "price": "25000.00",
            "stock": 10,
            "category": "Perifericos",
            "image_url": "",
        },
    )
    assert product_resp.status_code == 201
    product_id = product_resp.json()["id"]

    created_ids = []
    for _ in range(3):
        assert (
            client.post(
                "/cart/items",
                headers=user_headers,
                json={"product_id": product_id, "quantity": 1},
            ).status_code
            == 200
        )
        order_resp = client.post("/orders", headers=user_headers)
        assert order_resp.status_code == 201
        created_ids.append(order_resp.json()["id"])

    assert created_ids == [1, 2, 3]

    # Delete order #1 -> remaining orders become #1 and #2
    assert client.delete("/admin/orders/1", headers=admin_headers).status_code == 200
    remaining = client.get("/admin/orders", headers=admin_headers).json()
    assert sorted(o["id"] for o in remaining) == [1, 2]
    assert all(len(o["items"]) == 1 for o in remaining)

    # Delete order #1 again -> single remaining order becomes #1
    assert client.delete("/admin/orders/1", headers=admin_headers).status_code == 200
    remaining = client.get("/admin/orders", headers=admin_headers).json()
    assert [o["id"] for o in remaining] == [1]
    assert len(remaining[0]["items"]) == 1

    # Creating a new order continues at #2
    assert (
        client.post(
            "/cart/items",
            headers=user_headers,
            json={"product_id": product_id, "quantity": 1},
        ).status_code
        == 200
    )
    new_order = client.post("/orders", headers=user_headers)
    assert new_order.status_code == 201
    assert new_order.json()["id"] == 2
