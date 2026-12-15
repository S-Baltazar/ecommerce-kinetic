from decimal import Decimal

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.product import Product
from app.models.user import User, UserRole
from app.security import create_access_token, hash_password


def _auth_header(user: User) -> dict[str, str]:
    token = create_access_token(user_id=user.id, role=user.role.value)
    return {"Authorization": f"Bearer {token}"}


def _create_customer(db_session: Session, email: str = "cartuser@tienda.com") -> User:
    user = User(
        email=email,
        password_hash=hash_password("Cart1234!"),
        full_name="Cart User",
        role=UserRole.CUSTOMER,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def test_products_filtering_and_inactive_exclusion(
    client: TestClient, db_session: Session
) -> None:
    p1 = Product(
        name="RTX 4070 Super",
        description="GPU 12GB",
        price=Decimal("900000.00"),
        stock=4,
        category="Placas de Video",
        is_active=True,
    )
    p2 = Product(
        name="Mouse Gamer X",
        description="Mouse 8000 DPI",
        price=Decimal("45000.00"),
        stock=10,
        category="Periféricos",
        is_active=True,
    )
    p_inactive = Product(
        name="Producto Oculto",
        description="Desactivado",
        price=Decimal("10000.00"),
        stock=5,
        category="Periféricos",
        is_active=False,
    )
    db_session.add_all([p1, p2, p_inactive])
    db_session.commit()
    db_session.refresh(p_inactive)

    res_all = client.get("/products")
    assert res_all.status_code == 200
    names = [item["name"] for item in res_all.json()]
    assert "RTX 4070 Super" in names
    assert "Mouse Gamer X" in names
    assert "Producto Oculto" not in names

    res_cat = client.get("/products", params={"category": "Periféricos"})
    assert res_cat.status_code == 200
    assert [item["name"] for item in res_cat.json()] == ["Mouse Gamer X"]

    res_price = client.get(
        "/products", params={"min_price": "100000", "max_price": "950000"}
    )
    assert res_price.status_code == 200
    assert [item["name"] for item in res_price.json()] == ["RTX 4070 Super"]

    res_inactive = client.get(f"/products/{p_inactive.id}")
    assert res_inactive.status_code == 404


def test_cart_requires_authentication(client: TestClient) -> None:
    assert client.get("/cart").status_code == 401
    assert client.post("/cart/items", json={"product_id": 1, "quantity": 1}).status_code == 401


def test_cart_crud_and_stock_validation(
    client: TestClient, db_session: Session
) -> None:
    user = _create_customer(db_session)
    headers = _auth_header(user)

    product = Product(
        name="Monitor 144Hz",
        description="IPS 24 pulgadas",
        price=Decimal("250000.00"),
        stock=3,
        category="Monitores",
        is_active=True,
    )
    inactive = Product(
        name="Monitor Viejo",
        description="Inactivo",
        price=Decimal("100000.00"),
        stock=5,
        category="Monitores",
        is_active=False,
    )
    db_session.add_all([product, inactive])
    db_session.commit()
    db_session.refresh(product)
    db_session.refresh(inactive)

    # Cannot add inactive product
    assert (
        client.post(
            "/cart/items",
            json={"product_id": inactive.id, "quantity": 1},
            headers=headers,
        ).status_code
        == 404
    )

    # Add 2 units
    res_add = client.post(
        "/cart/items",
        json={"product_id": product.id, "quantity": 2},
        headers=headers,
    )
    assert res_add.status_code == 200
    assert res_add.json()["items"][0]["quantity"] == 2
    assert Decimal(res_add.json()["total"]) == Decimal("500000.00")

    # Adding 2 more exceeds stock (3)
    res_over = client.post(
        "/cart/items",
        json={"product_id": product.id, "quantity": 2},
        headers=headers,
    )
    assert res_over.status_code == 400

    # Patch quantity to 3 succeeds
    res_patch = client.patch(
        f"/cart/items/{product.id}",
        json={"quantity": 3},
        headers=headers,
    )
    assert res_patch.status_code == 200
    assert res_patch.json()["items"][0]["quantity"] == 3

    # Patch quantity to 0 removes item
    res_zero = client.patch(
        f"/cart/items/{product.id}",
        json={"quantity": 0},
        headers=headers,
    )
    assert res_zero.status_code == 200
    assert res_zero.json()["items"] == []
    assert Decimal(res_zero.json()["total"]) == Decimal("0.00")

    # Re-add and clear cart
    client.post(
        "/cart/items",
        json={"product_id": product.id, "quantity": 1},
        headers=headers,
    )
    res_clear = client.delete("/cart", headers=headers)
    assert res_clear.status_code == 200
    assert res_clear.json()["items"] == []
