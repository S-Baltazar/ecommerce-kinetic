from decimal import Decimal
from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.product import Product
from app.services import pc_benchmark_service


def _seed_sample_parts(db: Session) -> dict[str, Product]:
    parts = {
        "cpu_low": Product(
            name="Procesador AMD Ryzen 5 4500 4.1GHz AM4 + Cooler",
            description="AM4",
            price=Decimal("155650.00"),
            stock=10,
            category="Procesadores",
            image_url="https://example.com/cpu1.jpg",
        ),
        "cpu_high": Product(
            name="Procesador AMD Ryzen 7 7800X3D 5.0GHz AM5 3D V-Cache",
            description="AM5",
            price=Decimal("663153.00"),
            stock=5,
            category="Procesadores",
            image_url="https://example.com/cpu2.jpg",
        ),
        "mother_am4": Product(
            name="Motherboard Asrock B550M-HDV DDR4 AM4",
            description="AM4 DDR4",
            price=Decimal("120000.00"),
            stock=10,
            category="Motherboards",
            image_url="https://example.com/mb1.jpg",
        ),
        "ram_8_ddr4": Product(
            name="Memoria Patriot Viper Steel 8GB DDR4 3200MHz CL16",
            description="8GB DDR4",
            price=Decimal("35000.00"),
            stock=15,
            category="Memorias RAM",
            image_url="https://example.com/ram8.jpg",
        ),
        "ram_16_ddr4": Product(
            name="Memoria Corsair Vengeance RGB RS 16GB DDR4 3200MHz CL16",
            description="16GB DDR4",
            price=Decimal("70000.00"),
            stock=15,
            category="Memorias RAM",
            image_url="https://example.com/ram16.jpg",
        ),
        "ram_32_ddr5": Product(
            name="Memoria Team T-Force Delta RGB 32GB (2x16GB) DDR5 6000MHz CL30",
            description="32GB DDR5",
            price=Decimal("180000.00"),
            stock=8,
            category="Memorias RAM",
            image_url="https://example.com/ram32.jpg",
        ),
        "gpu_high": Product(
            name="Placa de Video MSI GeForce RTX 5070 12GB GDDR7 VENTUS 2X OC",
            description="RTX 5070",
            price=Decimal("1200000.00"),
            stock=4,
            category="Placas de Video",
            image_url="https://example.com/gpu1.jpg",
        ),
        "ssd_240": Product(
            name="SSD Kingston A400 240GB SATA 2.5\"",
            description="240GB",
            price=Decimal("30000.00"),
            stock=10,
            category="Almacenamiento",
            image_url="https://example.com/ssd240.jpg",
        ),
        "ssd_1tb": Product(
            name="SSD M.2 NVMe Kingston NV3 1TB PCIe 4.0 6000MB/s",
            description="1TB",
            price=Decimal("95000.00"),
            stock=10,
            category="Almacenamiento",
            image_url="https://example.com/ssd1tb.jpg",
        ),
    }
    for p in parts.values():
        db.add(p)
    db.commit()
    for p in parts.values():
        db.refresh(p)
    return parts


def test_popular_games_endpoint(client: TestClient) -> None:
    res = client.get("/pc-test/games/popular")
    assert res.status_code == 200
    data = res.json()
    assert len(data) >= 5
    assert any(g["name"] == "Cyberpunk 2077" for g in data)


def test_search_games_merges_curated_and_steam(client: TestClient, monkeypatch) -> None:
    fake_resp = MagicMock()
    fake_resp.status_code = 200
    fake_resp.json.return_value = {
        "items": [
            {"id": 570, "name": "Dota 2", "tiny_image": "https://steam/dota2.jpg", "metascore": "90"}
        ]
    }
    fake_client = MagicMock()
    fake_client.__enter__.return_value.get.return_value = fake_resp
    monkeypatch.setattr(pc_benchmark_service.httpx, "Client", lambda **kwargs: fake_client)

    res = client.get("/pc-test/games/search", params={"q": "Dota"})
    assert res.status_code == 200
    data = res.json()
    assert any(g["name"] == "Dota 2" and g["app_id"] == 570 for g in data)


def test_analyze_high_end_build_passes(client: TestClient, db_session: Session, monkeypatch) -> None:
    parts = _seed_sample_parts(db_session)
    # Force fallback to curated data cleanly without external HTTP
    fake_client = MagicMock()
    fake_client.__enter__.return_value.get.side_effect = Exception("offline")
    monkeypatch.setattr(pc_benchmark_service.httpx, "Client", lambda **kwargs: fake_client)

    res = client.post(
        "/pc-test/analyze",
        json={
            "game_query": "Cyberpunk 2077",
            "build": {
                "cpu_id": parts["cpu_high"].id,
                "gpu_id": parts["gpu_high"].id,
                "ram_id": parts["ram_32_ddr5"].id,
                "storage_ids": [parts["ssd_1tb"].id],
            },
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["verdict"] == "EXCELENTE"
    assert data["suggestions"] == []
    assert all(c["status"] == "optimal" for c in data["checks"])


def test_analyze_insufficient_build_suggests_compatible_upgrades(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    parts = _seed_sample_parts(db_session)
    fake_client = MagicMock()
    fake_client.__enter__.return_value.get.side_effect = Exception("offline")
    monkeypatch.setattr(pc_benchmark_service.httpx, "Client", lambda **kwargs: fake_client)

    # Low build: Ryzen 5 4500 (no iGPU), no GPU, 8GB DDR4 RAM, AM4 DDR4 mother
    res = client.post(
        "/pc-test/analyze",
        json={
            "game_query": "Cyberpunk 2077",
            "build": {
                "cpu_id": parts["cpu_low"].id,
                "motherboard_id": parts["mother_am4"].id,
                "ram_id": parts["ram_8_ddr4"].id,
                "gpu_id": None,
                "storage_ids": [parts["ssd_1tb"].id],
            },
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["verdict"] == "NO_CUMPLE"

    suggestion_slots = {s["slot"] for s in data["suggestions"]}
    assert "gpu" in suggestion_slots
    assert "ram" in suggestion_slots

    # Ensure DDR4 motherboard only receives DDR4 RAM suggestions, not DDR5
    ram_suggestions = [s for s in data["suggestions"] if s["slot"] == "ram"]
    assert all("DDR4" in s["name"] for s in ram_suggestions)


def test_analyze_parses_live_steam_response(client: TestClient, db_session: Session, monkeypatch) -> None:
    parts = _seed_sample_parts(db_session)

    def fake_get(url: str, params=None):
        resp = MagicMock()
        resp.status_code = 200
        if "appdetails" in url:
            resp.json.return_value = {
                "12345": {
                    "success": True,
                    "data": {
                        "name": "Test Steam Game",
                        "header_image": "https://steam/header.jpg",
                        "metacritic": {"score": 88, "url": "https://metacritic/test"},
                        "genres": [{"description": "Action"}],
                        "pc_requirements": {
                            "minimum": "<strong>Minimum:</strong><ul><li>Processor: Intel Core i5-8400</li><li>Memory: 16 GB RAM</li><li>Graphics: NVIDIA GTX 1060 6GB</li><li>Storage: 50 GB available space</li></ul>",
                            "recommended": "<strong>Recommended:</strong><ul><li>Processor: Intel Core i7-12700</li><li>Memory: 16 GB RAM</li><li>Graphics: NVIDIA RTX 3070 8GB</li><li>Storage: 50 GB available space</li></ul>",
                        },
                    },
                }
            }
        elif "appreviews" in url:
            resp.json.return_value = {
                "success": 1,
                "query_summary": {
                    "review_score_desc": "Very Positive",
                    "total_positive": 900,
                    "total_reviews": 1000,
                },
            }
        return resp

    fake_client = MagicMock()
    fake_client.__enter__.return_value.get.side_effect = fake_get
    monkeypatch.setattr(pc_benchmark_service.httpx, "Client", lambda **kwargs: fake_client)

    res = client.post(
        "/pc-test/analyze",
        json={
            "steam_app_id": 12345,
            "build": {
                "cpu_id": parts["cpu_high"].id,
                "gpu_id": parts["gpu_high"].id,
                "ram_id": parts["ram_32_ddr5"].id,
                "storage_ids": [parts["ssd_1tb"].id],
            },
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["game"]["name"] == "Test Steam Game"
    assert data["game"]["metacritic_score"] == 88
    assert data["game"]["steam_positive_pct"] == 90
    assert data["verdict"] == "EXCELENTE"


def test_analyze_requires_game(client: TestClient) -> None:
    res = client.post("/pc-test/analyze", json={"game_query": "   ", "build": {}})
    assert res.status_code == 422
