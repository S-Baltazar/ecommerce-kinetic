import asyncio
import time
from decimal import Decimal

import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.dependencies import get_db
from app.main import app
from app.models.product import Product
from app.models.user import User, UserRole
from app.security import create_access_token, hash_password


def _percentile(sorted_values: list[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    idx = min(len(sorted_values) - 1, max(0, int(round((pct / 100.0) * (len(sorted_values) - 1)))))
    return sorted_values[idx]


def test_load_and_chaos_backend_resilience_and_p90(tmp_path) -> None:
    """Simulate concurrent real traffic + chaos faults and verify 0 5xx errors and healthy p90 latency."""
    db_file = tmp_path / "load_chaos.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False, "timeout": 30},
        pool_size=20,
        max_overflow=20,
    )
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    # Seed products (including a scarce item for concurrent oversell chaos test)
    db = TestingSession()
    scarce_product = Product(
        name="RTX 5090 Edición Limitada",
        description="Stock limitado para test de concurrencia",
        price=Decimal("3500000.00"),
        stock=3,
        category="Placas de Video",
        is_active=True,
    )
    normal_product = Product(
        name="Mousepad XL Kinetic",
        description="Control speed",
        price=Decimal("25000.00"),
        stock=500,
        category="Periféricos",
        is_active=True,
    )
    db.add_all([scarce_product, normal_product])

    users: list[User] = []
    for i in range(10):
        u = User(
            email=f"loaduser{i}@tienda.com",
            password_hash=hash_password("Load1234!"),
            full_name=f"Load User {i}",
            role=UserRole.CUSTOMER,
            is_active=True,
        )
        users.append(u)
    db.add_all(users)
    db.commit()
    db.refresh(scarce_product)
    db.refresh(normal_product)
    for u in users:
        db.refresh(u)

    tokens = [create_access_token(user_id=u.id, role=u.role.value) for u in users]
    scarce_id = scarce_product.id
    normal_id = normal_product.id
    db.close()

    async def _run() -> tuple[list[float], list[int], list[int]]:
        latencies_ms: list[float] = []
        status_codes: list[int] = []
        order_statuses: list[int] = []

        transport = httpx.ASGITransport(app=app, raise_app_exceptions=False)
        sem = asyncio.Semaphore(15)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            # 1. Load burst: 120 mixed read/write requests (up to 15 concurrent)
            async def hit(idx: int) -> None:
                async with sem:
                    t0 = time.perf_counter()
                    mod = idx % 6
                    if mod == 0:
                        resp = await ac.get("/health")
                    elif mod == 1:
                        resp = await ac.get("/products", params={"q": "Mousepad"})
                    elif mod == 2:
                        resp = await ac.get(f"/products/{normal_id}")
                    elif mod == 3:
                        resp = await ac.post("/chat", json={"message": "hola kiny"})
                    elif mod == 4:
                        resp = await ac.get("/pc-test/games/popular")
                    else:
                        # Chaos: invalid token + non-existent product + profanity guardrail
                        sub = idx % 3
                        if sub == 0:
                            resp = await ac.get("/cart", headers={"Authorization": "Bearer invalid.jwt.token"})
                        elif sub == 1:
                            resp = await ac.get("/products/9999999")
                        else:
                            resp = await ac.post("/chat", json={"message": "sos una mierda"})
                    elapsed = (time.perf_counter() - t0) * 1000.0
                    latencies_ms.append(elapsed)
                    status_codes.append(resp.status_code)

            await asyncio.gather(*(hit(i) for i in range(120)))

            # 2. Chaos race condition: 10 users simultaneously try to buy 1 unit of a product with stock=3
            for tok in tokens:
                add_res = await ac.post(
                    "/cart/items",
                    json={"product_id": scarce_id, "quantity": 1},
                    headers={"Authorization": f"Bearer {tok}"},
                )
                assert add_res.status_code == 200

            async def race_order(tok: str) -> None:
                t0 = time.perf_counter()
                resp = await ac.post(
                    "/orders",
                    json={"whatsapp_number": "1155550000"},
                    headers={"Authorization": f"Bearer {tok}"},
                )
                latencies_ms.append((time.perf_counter() - t0) * 1000.0)
                status_codes.append(resp.status_code)
                order_statuses.append(resp.status_code)

            await asyncio.gather(*(race_order(tok) for tok in tokens))

        return latencies_ms, status_codes, order_statuses

    try:
        latencies_ms, status_codes, order_statuses = asyncio.run(_run())
    finally:
        app.dependency_overrides.clear()

    latencies_ms.sort()
    p50 = _percentile(latencies_ms, 50)
    p90 = _percentile(latencies_ms, 90)
    p95 = _percentile(latencies_ms, 95)
    p99 = _percentile(latencies_ms, 99)
    server_errors = [code for code in status_codes if code >= 500]

    print(
        f"\n[LOAD+CHAOS] total={len(status_codes)} p50={p50:.2f}ms "
        f"p90={p90:.2f}ms p95={p95:.2f}ms p99={p99:.2f}ms 5xx={len(server_errors)}"
    )

    # Zero 5xx server crashes allowed under load & chaos
    assert len(server_errors) == 0, f"Unexpected 5xx responses: {server_errors}"

    # Verify stock never went negative and at most 3 orders succeeded
    check_db = TestingSession()
    refreshed = check_db.get(Product, scarce_id)
    assert refreshed is not None
    assert refreshed.stock >= 0
    assert order_statuses.count(201) <= 3
    check_db.close()
    Base.metadata.drop_all(bind=engine)

    # p90 latency budget
    assert p90 < 1000.0, f"p90 too high: {p90:.2f}ms"
