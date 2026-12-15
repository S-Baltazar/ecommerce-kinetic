from __future__ import annotations

import html
import re
from dataclasses import dataclass
from typing import Any

import httpx
from sqlalchemy.orm import Session

from app.models.product import Product

STEAM_SEARCH_URL = "https://store.steampowered.com/api/storesearch/"
STEAM_APPDETAILS_URL = "https://store.steampowered.com/api/appdetails"
STEAM_APPREVIEWS_URL = "https://store.steampowered.com/appreviews/{app_id}"
REQUEST_TIMEOUT = 5.0


@dataclass
class HardwareSpec:
    cpu_name: str
    cpu_score: int
    cpu_socket: str | None
    has_igpu: bool
    gpu_name: str
    gpu_score: int
    gpu_vram_gb: int
    ram_gb: int
    ram_type: str | None
    storage_gb: int
    has_ssd: bool
    psu_watts: int
    motherboard_socket: str | None
    motherboard_ram_type: str | None


@dataclass
class RequirementTier:
    cpu_text: str
    gpu_text: str
    ram_text: str
    storage_text: str
    os_text: str
    cpu_score: int
    gpu_score: int
    ram_gb: int
    vram_gb: int
    storage_gb: int


# Curated popular games (both Steam titles & non-Steam esports/hits) as fast presets and fallback
CURATED_GAMES: list[dict[str, Any]] = [
    {
        "app_id": 1091500,
        "name": "Cyberpunk 2077",
        "source": "Steam + Metacritic",
        "metacritic_score": 86,
        "steam_review_desc": "Muy positivos",
        "steam_positive_pct": 84,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg",
        "genres": ["RPG", "Acción", "Mundo Abierto"],
        "minimum": RequirementTier(
            cpu_text="Core i7-6700 / Ryzen 5 1600",
            gpu_text="GeForce GTX 1060 6GB / Radeon RX 580 8GB",
            ram_text="12 GB RAM",
            storage_text="70 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=38,
            gpu_score=40,
            ram_gb=12,
            vram_gb=6,
            storage_gb=70,
        ),
        "recommended": RequirementTier(
            cpu_text="Core i7-12700 / Ryzen 7 7800X3D",
            gpu_text="GeForce RTX 2060 Super 8GB / Radeon RX 5700 XT",
            ram_text="16 GB RAM",
            storage_text="70 GB NVMe SSD",
            os_text="Windows 10 64-bit",
            cpu_score=75,
            gpu_score=64,
            ram_gb=16,
            vram_gb=8,
            storage_gb=70,
        ),
    },
    {
        "app_id": 730,
        "name": "Counter-Strike 2",
        "source": "Steam + Steam Reviews",
        "metacritic_score": 83,
        "steam_review_desc": "Muy positivos",
        "steam_positive_pct": 87,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/730/header.jpg",
        "genres": ["FPS", "Competitivo", "Esports"],
        "minimum": RequirementTier(
            cpu_text="4 hilos - Intel Core i5 750 o superior",
            gpu_text="GPU 1GB+ compatible con DirectX 11",
            ram_text="8 GB RAM",
            storage_text="85 GB espacio disponible",
            os_text="Windows 10",
            cpu_score=25,
            gpu_score=20,
            ram_gb=8,
            vram_gb=2,
            storage_gb=85,
        ),
        "recommended": RequirementTier(
            cpu_text="Core i5-12400 / Ryzen 5 5600",
            gpu_text="GeForce RTX 3060 / Radeon RX 6600",
            ram_text="16 GB RAM",
            storage_text="85 GB SSD",
            os_text="Windows 10/11 64-bit",
            cpu_score=58,
            gpu_score=58,
            ram_gb=16,
            vram_gb=6,
            storage_gb=85,
        ),
    },
    {
        "app_id": 1245620,
        "name": "ELDEN RING",
        "source": "Steam + Metacritic",
        "metacritic_score": 94,
        "steam_review_desc": "Muy positivos",
        "steam_positive_pct": 93,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg",
        "genres": ["Action RPG", "Souls-like"],
        "minimum": RequirementTier(
            cpu_text="Intel Core i5-8400 / AMD Ryzen 3 3300X",
            gpu_text="NVIDIA GeForce GTX 1060 3GB / AMD Radeon RX 580 4GB",
            ram_text="12 GB RAM",
            storage_text="60 GB espacio disponible",
            os_text="Windows 10",
            cpu_score=40,
            gpu_score=38,
            ram_gb=12,
            vram_gb=4,
            storage_gb=60,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel Core i7-8700K / AMD Ryzen 5 3600X",
            gpu_text="NVIDIA GeForce GTX 1070 8GB / AMD Radeon RX Vega 56",
            ram_text="16 GB RAM",
            storage_text="60 GB SSD",
            os_text="Windows 10/11",
            cpu_score=55,
            gpu_score=54,
            ram_gb=16,
            vram_gb=8,
            storage_gb=60,
        ),
    },
    {
        "app_id": 1174180,
        "name": "Red Dead Redemption 2",
        "source": "Steam + Metacritic",
        "metacritic_score": 93,
        "steam_review_desc": "Muy positivos",
        "steam_positive_pct": 91,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg",
        "genres": ["Aventura", "Mundo Abierto"],
        "minimum": RequirementTier(
            cpu_text="Intel Core i5-2500K / AMD FX-6300",
            gpu_text="NVIDIA GeForce GTX 770 2GB / AMD Radeon R9 280 3GB",
            ram_text="8 GB RAM",
            storage_text="150 GB espacio disponible",
            os_text="Windows 10",
            cpu_score=30,
            gpu_score=30,
            ram_gb=8,
            vram_gb=3,
            storage_gb=150,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel Core i7-4770K / AMD Ryzen 5 1500X",
            gpu_text="NVIDIA GeForce GTX 1060 6GB / AMD Radeon RX 480 4GB",
            ram_text="12 GB RAM",
            storage_text="150 GB SSD",
            os_text="Windows 10",
            cpu_score=44,
            gpu_score=44,
            ram_gb=12,
            vram_gb=6,
            storage_gb=150,
        ),
    },
    {
        "app_id": 1086940,
        "name": "Baldur's Gate 3",
        "source": "Steam + Metacritic",
        "metacritic_score": 96,
        "steam_review_desc": "Extremadamente positivos",
        "steam_positive_pct": 96,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1086940/header.jpg",
        "genres": ["RPG", "Estrategia"],
        "minimum": RequirementTier(
            cpu_text="Intel I5 4690 / AMD FX 8350",
            gpu_text="Nvidia GTX 970 / RX 480 (4GB+ VRAM)",
            ram_text="8 GB RAM",
            storage_text="150 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=36,
            gpu_score=38,
            ram_gb=8,
            vram_gb=4,
            storage_gb=150,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel i7 8700K / AMD r5 3600",
            gpu_text="Nvidia 2060 Super / RX 5700 XT (8GB+ VRAM)",
            ram_text="16 GB RAM",
            storage_text="150 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=56,
            gpu_score=64,
            ram_gb=16,
            vram_gb=8,
            storage_gb=150,
        ),
    },
    {
        "app_id": 2358720,
        "name": "Black Myth: Wukong",
        "source": "Steam + Metacritic",
        "metacritic_score": 81,
        "steam_review_desc": "Extremadamente positivos",
        "steam_positive_pct": 96,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/2358720/header.jpg",
        "genres": ["Acción", "RPG"],
        "minimum": RequirementTier(
            cpu_text="Intel Core i5-8400 / AMD Ryzen 5 1600",
            gpu_text="NVIDIA GeForce GTX 1060 6GB / AMD Radeon RX 580 8GB",
            ram_text="16 GB RAM",
            storage_text="130 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=44,
            gpu_score=44,
            ram_gb=16,
            vram_gb=6,
            storage_gb=130,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel Core i7-9700 / AMD Ryzen 5 5500",
            gpu_text="NVIDIA GeForce RTX 2060 / AMD Radeon RX 5700 XT / RTX 4060",
            ram_text="16 GB RAM",
            storage_text="130 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=60,
            gpu_score=65,
            ram_gb=16,
            vram_gb=8,
            storage_gb=130,
        ),
    },
    {
        "app_id": 990080,
        "name": "Hogwarts Legacy",
        "source": "Steam + Metacritic",
        "metacritic_score": 84,
        "steam_review_desc": "Muy positivos",
        "steam_positive_pct": 90,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/990080/header.jpg",
        "genres": ["RPG", "Aventura"],
        "minimum": RequirementTier(
            cpu_text="Intel Core i5-6600 / AMD Ryzen 5 1400",
            gpu_text="NVIDIA GeForce GTX 960 4GB / AMD Radeon RX 470 4GB",
            ram_text="16 GB RAM",
            storage_text="85 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=38,
            gpu_score=36,
            ram_gb=16,
            vram_gb=4,
            storage_gb=85,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel Core i7-8700 / AMD Ryzen 5 3600",
            gpu_text="NVIDIA GeForce 1080 Ti / AMD Radeon RX 5700 XT",
            ram_text="16 GB RAM",
            storage_text="85 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=56,
            gpu_score=62,
            ram_gb=16,
            vram_gb=8,
            storage_gb=85,
        ),
    },
    {
        "app_id": 271590,
        "name": "Grand Theft Auto V",
        "source": "Steam + Metacritic",
        "metacritic_score": 96,
        "steam_review_desc": "Muy positivos",
        "steam_positive_pct": 87,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/271590/header.jpg",
        "genres": ["Acción", "Mundo Abierto"],
        "minimum": RequirementTier(
            cpu_text="Intel Core 2 Quad Q6600 / AMD Phenom 9850",
            gpu_text="NVIDIA 9800 GT 1GB / AMD HD 4870 1GB",
            ram_text="4 GB RAM",
            storage_text="120 GB espacio disponible",
            os_text="Windows 10 64-bit",
            cpu_score=20,
            gpu_score=18,
            ram_gb=4,
            vram_gb=2,
            storage_gb=120,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel Core i5 3470 / AMD X8 FX-8350",
            gpu_text="NVIDIA GTX 660 2GB / AMD HD 7870 2GB",
            ram_text="8 GB RAM",
            storage_text="120 GB SSD",
            os_text="Windows 10 64-bit",
            cpu_score=32,
            gpu_score=32,
            ram_gb=8,
            vram_gb=2,
            storage_gb=120,
        ),
    },
    {
        "app_id": None,
        "name": "VALORANT",
        "source": "Riot Games + Metacritic",
        "metacritic_score": 80,
        "steam_review_desc": "Altamente competitivo",
        "steam_positive_pct": 85,
        "header_image": "https://cmsassets.rgpub.io/sanity/images/dsfx7636/news/7b76209193f1bfe190d3ae6ef8728328870be9c3-1920x1080.jpg",
        "genres": ["FPS", "Esports"],
        "minimum": RequirementTier(
            cpu_text="Intel Core 2 Duo E8400 / AMD Athlon 200GE",
            gpu_text="Intel HD 4000 / Radeon R5 200",
            ram_text="4 GB RAM",
            storage_text="30 GB espacio disponible",
            os_text="Windows 10/11 64-bit",
            cpu_score=18,
            gpu_score=15,
            ram_gb=4,
            vram_gb=1,
            storage_gb=30,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel i3-4150 / AMD Ryzen 3 1200",
            gpu_text="GeForce GT 730 / Radeon R7 240 (144+ FPS con GTX 1050 / RX 570)",
            ram_text="8 GB RAM",
            storage_text="30 GB SSD",
            os_text="Windows 10/11 64-bit",
            cpu_score=34,
            gpu_score=32,
            ram_gb=8,
            vram_gb=2,
            storage_gb=30,
        ),
    },
    {
        "app_id": None,
        "name": "Fortnite",
        "source": "Epic Games + Metacritic",
        "metacritic_score": 81,
        "steam_review_desc": "Muy popular",
        "steam_positive_pct": 82,
        "header_image": "https://cdn2.unrealengine.com/social-image-chapter4-s3-3840x2160-d35912cc25ad.jpg",
        "genres": ["Battle Royale", "Acción"],
        "minimum": RequirementTier(
            cpu_text="Intel Core i3-3225 3.3 GHz",
            gpu_text="Intel HD 4000 / AMD Radeon Vega 8",
            ram_text="8 GB RAM",
            storage_text="45 GB espacio disponible",
            os_text="Windows 10 64-bit",
            cpu_score=24,
            gpu_score=18,
            ram_gb=8,
            vram_gb=2,
            storage_gb=45,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel Core i5-7300U / AMD Ryzen 3 3300U",
            gpu_text="NVIDIA GTX 960 / AMD R9 280 (DX12: RTX 3060 / RX 7600)",
            ram_text="16 GB RAM",
            storage_text="45 GB NVMe SSD",
            os_text="Windows 10/11 64-bit",
            cpu_score=46,
            gpu_score=50,
            ram_gb=16,
            vram_gb=4,
            storage_gb=45,
        ),
    },
    {
        "app_id": 1551360,
        "name": "Forza Horizon 5",
        "source": "Steam + Metacritic",
        "metacritic_score": 92,
        "steam_review_desc": "Muy positivos",
        "steam_positive_pct": 89,
        "header_image": "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1551360/header.jpg",
        "genres": ["Carreras", "Mundo Abierto"],
        "minimum": RequirementTier(
            cpu_text="Intel i5-4460 / AMD Ryzen 3 1200",
            gpu_text="NVidia GTX 970 / AMD RX 470",
            ram_text="8 GB RAM",
            storage_text="110 GB espacio disponible",
            os_text="Windows 10",
            cpu_score=34,
            gpu_score=36,
            ram_gb=8,
            vram_gb=4,
            storage_gb=110,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel i5-8400 / AMD Ryzen 5 1500X",
            gpu_text="NVidia GTX 1070 / AMD RX 590",
            ram_text="16 GB RAM",
            storage_text="110 GB SSD",
            os_text="Windows 10",
            cpu_score=50,
            gpu_score=54,
            ram_gb=16,
            vram_gb=8,
            storage_gb=110,
        ),
    },
    {
        "app_id": None,
        "name": "Alan Wake 2",
        "source": "Epic Games + Metacritic",
        "metacritic_score": 89,
        "steam_review_desc": "Aclamado por la crítica",
        "steam_positive_pct": 91,
        "header_image": "https://cdn1.epicgames.com/offer/c4763f236d08423eb47b4c3008779c84/EGS_AlanWake2_RemedyEntertainment_S1_2560x1440-ec44404c0b41bc457cb94cd72cf85872",
        "genres": ["Survival Horror", "Acción"],
        "minimum": RequirementTier(
            cpu_text="Intel i5-7600K / AMD equivalente",
            gpu_text="GeForce RTX 2060 / Radeon RX 6600 (6GB VRAM)",
            ram_text="16 GB RAM",
            storage_text="90 GB SSD",
            os_text="Windows 10/11 64-bit",
            cpu_score=48,
            gpu_score=58,
            ram_gb=16,
            vram_gb=6,
            storage_gb=90,
        ),
        "recommended": RequirementTier(
            cpu_text="AMD Ryzen 7 3700X / Intel equivalente",
            gpu_text="GeForce RTX 3070 / Radeon RX 6700 XT (8GB VRAM)",
            ram_text="16 GB RAM",
            storage_text="90 GB NVMe SSD",
            os_text="Windows 10/11 64-bit",
            cpu_score=68,
            gpu_score=74,
            ram_gb=16,
            vram_gb=8,
            storage_gb=90,
        ),
    },
]


def _clean_html(raw: str) -> str:
    text = re.sub(r"<br\s*/?>", "\n", raw, flags=re.IGNORECASE)
    text = re.sub(r"</li>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    lines = [re.sub(r"\s+", " ", line).strip() for line in text.splitlines()]
    return "\n".join(line for line in lines if line)


def _score_cpu_text(text: str) -> int:
    u = text.upper()
    if "7800X3D" in u or "9800X3D" in u or "14900" in u or "13900" in u or "ULTRA 9" in u:
        return 95
    if "9600X" in u or "7700" in u or "14700" in u or "13700" in u:
        return 85
    if "7600" in u or "14600" in u or "12700" in u or "5800X3D" in u:
        return 76
    if "14400" in u or "13400" in u or "5700X" in u or "5700" in u:
        return 68
    if "12400" in u or "5600" in u or "11400" in u or "3700X" in u:
        return 60
    if "14100" in u or "13100" in u or "12100" in u or "4500" in u or "3600" in u:
        return 50
    if "10400" in u or "9700" in u or "8700" in u or "2600" in u or "2700" in u:
        return 46
    if "8400" in u or "6700" in u or "1600" in u or "3300X" in u or "1500X" in u:
        return 38
    if "6600" in u or "4690" in u or "4770" in u or "4460" in u or "1400" in u or "1200" in u:
        return 32
    if "I9" in u or "RYZEN 9" in u:
        return 85
    if "I7" in u or "RYZEN 7" in u:
        return 66
    if "I5" in u or "RYZEN 5" in u:
        return 50
    if "I3" in u or "RYZEN 3" in u:
        return 34
    if "FX-" in u or "PHENOM" in u or "CORE 2" in u or "ATHLON" in u:
        return 22
    return 40


def _score_gpu_text(text: str) -> tuple[int, int]:
    """Return (score 1..100, vram_gb)."""
    u = text.upper()
    vram_match = re.search(r"(\d+)\s*GB", u)
    parsed_vram = int(vram_match.group(1)) if vram_match else 0

    rules: list[tuple[str, int, int]] = [
        ("5090", 100, 32),
        ("5080", 98, 16),
        ("4090", 99, 24),
        ("4080", 95, 16),
        ("5070 TI", 96, 16),
        ("5070", 94, 12),
        ("9070 XT", 94, 16),
        ("9070", 90, 16),
        ("4070 TI", 90, 12),
        ("4070", 86, 12),
        ("7900", 90, 20),
        ("7800 XT", 84, 16),
        ("9060 XT", 82, 16),
        ("5060 TI", 80, 8),
        ("3080", 82, 10),
        ("6800", 78, 16),
        ("4060 TI", 76, 8),
        ("5060", 74, 8),
        ("3070", 74, 8),
        ("6700 XT", 72, 12),
        ("4060", 68, 8),
        ("7600", 64, 8),
        ("3060 TI", 68, 8),
        ("3060", 62, 12),
        ("2070", 62, 8),
        ("5700 XT", 62, 8),
        ("6600 XT", 60, 8),
        ("6600", 56, 8),
        ("2060 SUPER", 60, 8),
        ("2060", 56, 6),
        ("3050", 50, 8),
        ("1080 TI", 60, 11),
        ("1080", 54, 8),
        ("1070", 50, 8),
        ("1660", 48, 6),
        ("RX 590", 45, 8),
        ("RX 580", 40, 8),
        ("1060", 40, 6),
        ("1650", 36, 4),
        ("RX 570", 36, 4),
        ("RX 480", 38, 4),
        ("RX 470", 34, 4),
        ("970", 36, 4),
        ("960", 32, 4),
        ("1050", 30, 4),
        ("770", 28, 2),
        ("750 TI", 24, 2),
        ("660", 24, 2),
        ("VEGA", 20, 2),
        ("UHD", 15, 2),
        ("HD 4000", 14, 1),
    ]
    for pattern, score, default_vram in rules:
        if pattern in u:
            return score, parsed_vram or default_vram
    return 40, parsed_vram or 4


def _extract_ram_gb(text: str) -> int:
    matches = re.findall(r"(\d+)\s*GB", text.upper())
    for m in matches:
        val = int(m)
        if 2 <= val <= 256:
            return val
    return 8


def _extract_storage_gb(text: str) -> int:
    u = text.upper()
    tb_match = re.search(r"(\d+(?:\.\d+)?)\s*TB", u)
    if tb_match:
        return int(float(tb_match.group(1)) * 1000)
    gb_match = re.search(r"(\d+)\s*GB", u)
    if gb_match:
        return int(gb_match.group(1))
    return 50
    

def _parse_steam_requirements_html(raw_html: str | None) -> RequirementTier | None:
    if not raw_html:
        return None
    cleaned = _clean_html(raw_html)
    if not cleaned:
        return None

    def _find_field(labels: list[str], default: str) -> str:
        for line in cleaned.splitlines():
            lower = line.lower()
            for lbl in labels:
                if lbl in lower:
                    parts = line.split(":", 1)
                    if len(parts) == 2 and parts[1].strip():
                        return parts[1].strip()
                    return line
        return default

    cpu_text = _find_field(["processor:", "procesador:", "cpu:"], "Procesador estándar 4+ núcleos")
    gpu_text = _find_field(["graphics:", "gráficos:", "graficos:", "video:"], "GPU dedicada 4GB VRAM")
    ram_text = _find_field(["memory:", "memoria:", "ram:"], "8 GB RAM")
    storage_text = _find_field(["storage:", "almacenamiento:", "hard drive:", "espacio:"], "50 GB")
    os_text = _find_field(["os:", "so:", "sistema operativo:"], "Windows 10/11 64-bit")

    cpu_score = _score_cpu_text(cpu_text)
    gpu_score, vram_gb = _score_gpu_text(gpu_text)
    ram_gb = _extract_ram_gb(ram_text)
    storage_gb = _extract_storage_gb(storage_text)

    return RequirementTier(
        cpu_text=cpu_text,
        gpu_text=gpu_text,
        ram_text=ram_text,
        storage_text=storage_text,
        os_text=os_text,
        cpu_score=cpu_score,
        gpu_score=gpu_score,
        ram_gb=ram_gb,
        vram_gb=vram_gb,
        storage_gb=storage_gb,
    )


def search_games(query: str) -> list[dict[str, Any]]:
    """Search games via Steam Store API + curated catalog (for non-Steam or fallback)."""
    q = query.strip()
    results: list[dict[str, Any]] = []
    seen_names: set[str] = set()

    if q:
        q_lower = q.lower()
        for item in CURATED_GAMES:
            if q_lower in item["name"].lower():
                results.append(
                    {
                        "app_id": item["app_id"],
                        "name": item["name"],
                        "header_image": item["header_image"],
                        "source": item["source"],
                        "metacritic_score": item["metacritic_score"],
                        "steam_review_desc": item["steam_review_desc"],
                    }
                )
                seen_names.add(item["name"].lower())

        try:
            with httpx.Client(timeout=REQUEST_TIMEOUT) as client:
                resp = client.get(
                    STEAM_SEARCH_URL,
                    params={"term": q, "l": "spanish", "cc": "AR"},
                )
                if resp.status_code == 200:
                    data = resp.json()
                    for entry in data.get("items", [])[:10]:
                        name = entry.get("name", "")
                        if not name or name.lower() in seen_names:
                            continue
                        seen_names.add(name.lower())
                        metascore = entry.get("metascore")
                        results.append(
                            {
                                "app_id": entry.get("id"),
                                "name": name,
                                "header_image": entry.get("tiny_image", ""),
                                "source": "Steam Store",
                                "metacritic_score": int(metascore) if str(metascore).isdigit() else None,
                                "steam_review_desc": None,
                            }
                        )
        except Exception:
            pass

    return results[:12]


def get_popular_games() -> list[dict[str, Any]]:
    """Return curated popular benchmark games."""
    return [
        {
            "app_id": g["app_id"],
            "name": g["name"],
            "header_image": g["header_image"],
            "source": g["source"],
            "metacritic_score": g["metacritic_score"],
            "steam_review_desc": g["steam_review_desc"],
            "genres": g["genres"],
        }
        for g in CURATED_GAMES
    ]


def fetch_game_requirements(
    game_query: str | None,
    steam_app_id: int | None,
) -> dict[str, Any]:
    """Fetch game metadata, reviews (Steam + Metacritic), and PC requirements."""
    matched_curated: dict[str, Any] | None = None

    if steam_app_id is not None:
        matched_curated = next((g for g in CURATED_GAMES if g["app_id"] == steam_app_id), None)
    elif game_query:
        q_lower = game_query.strip().lower()
        matched_curated = next(
            (g for g in CURATED_GAMES if q_lower == g["name"].lower() or q_lower in g["name"].lower()),
            None,
        )
        if matched_curated and matched_curated["app_id"]:
            steam_app_id = matched_curated["app_id"]

    # If no app_id yet, search Steam
    if steam_app_id is None and game_query and not matched_curated:
        try:
            with httpx.Client(timeout=REQUEST_TIMEOUT) as client:
                s_resp = client.get(
                    STEAM_SEARCH_URL,
                    params={"term": game_query.strip(), "l": "english", "cc": "US"},
                )
                if s_resp.status_code == 200:
                    items = s_resp.json().get("items", [])
                    if items:
                        steam_app_id = items[0].get("id")
        except Exception:
            pass

    # Query Steam appdetails + appreviews when we have an app_id
    steam_data: dict[str, Any] | None = None
    review_summary: dict[str, Any] | None = None

    if steam_app_id is not None:
        try:
            with httpx.Client(timeout=REQUEST_TIMEOUT) as client:
                det_resp = client.get(
                    STEAM_APPDETAILS_URL,
                    params={"appids": str(steam_app_id), "l": "english"},
                )
                if det_resp.status_code == 200:
                    payload = det_resp.json().get(str(steam_app_id), {})
                    if payload.get("success") and isinstance(payload.get("data"), dict):
                        steam_data = payload["data"]

                rev_resp = client.get(
                    STEAM_APPREVIEWS_URL.format(app_id=steam_app_id),
                    params={"json": 1, "language": "all", "purchase_type": "all", "num_per_page": 0},
                )
                if rev_resp.status_code == 200:
                    rev_json = rev_resp.json()
                    if rev_json.get("success") == 1:
                        review_summary = rev_json.get("query_summary")
        except Exception:
            pass

    if steam_data:
        pc_req = steam_data.get("pc_requirements") or {}
        min_tier = _parse_steam_requirements_html(pc_req.get("minimum"))
        rec_tier = _parse_steam_requirements_html(pc_req.get("recommended"))

        if min_tier is None and matched_curated:
            min_tier = matched_curated["minimum"]
        if rec_tier is None and matched_curated:
            rec_tier = matched_curated["recommended"]

        if min_tier is None:
            min_tier = RequirementTier(
                cpu_text="Intel Core i5 / AMD Ryzen 5",
                gpu_text="NVIDIA GTX 1060 / AMD RX 580",
                ram_text="8 GB RAM",
                storage_text="50 GB",
                os_text="Windows 10 64-bit",
                cpu_score=40,
                gpu_score=40,
                ram_gb=8,
                vram_gb=4,
                storage_gb=50,
            )

        metacritic_info = steam_data.get("metacritic") or {}
        metacritic_score = metacritic_info.get("score") or (matched_curated["metacritic_score"] if matched_curated else None)
        metacritic_url = metacritic_info.get("url")

        positive_pct = None
        review_desc = None
        total_reviews = None
        if review_summary:
            pos = int(review_summary.get("total_positive") or 0)
            tot = int(review_summary.get("total_reviews") or 0)
            total_reviews = tot
            if tot > 0:
                positive_pct = round((pos / tot) * 100)
            review_desc = review_summary.get("review_score_desc")
        elif matched_curated:
            positive_pct = matched_curated["steam_positive_pct"]
            review_desc = matched_curated["steam_review_desc"]

        return {
            "app_id": steam_app_id,
            "name": steam_data.get("name") or (matched_curated["name"] if matched_curated else game_query),
            "header_image": steam_data.get("header_image") or (matched_curated["header_image"] if matched_curated else ""),
            "steam_url": f"https://store.steampowered.com/app/{steam_app_id}",
            "metacritic_score": metacritic_score,
            "metacritic_url": metacritic_url,
            "steam_review_desc": review_desc,
            "steam_positive_pct": positive_pct,
            "total_reviews": total_reviews,
            "genres": [g.get("description", "") for g in (steam_data.get("genres") or []) if g.get("description")],
            "source": "Steam Store API + Metacritic/Reviews",
            "minimum": min_tier,
            "recommended": rec_tier,
        }

    if matched_curated:
        return {
            "app_id": matched_curated["app_id"],
            "name": matched_curated["name"],
            "header_image": matched_curated["header_image"],
            "steam_url": f"https://store.steampowered.com/app/{matched_curated['app_id']}" if matched_curated["app_id"] else None,
            "metacritic_score": matched_curated["metacritic_score"],
            "metacritic_url": None,
            "steam_review_desc": matched_curated["steam_review_desc"],
            "steam_positive_pct": matched_curated["steam_positive_pct"],
            "total_reviews": None,
            "genres": matched_curated["genres"],
            "source": matched_curated["source"],
            "minimum": matched_curated["minimum"],
            "recommended": matched_curated["recommended"],
        }

    # Generic fallback if external API is unreachable and title isn't in curated list
    title = (game_query or "Juego personalizado").strip()
    return {
        "app_id": None,
        "name": title,
        "header_image": "",
        "steam_url": None,
        "metacritic_score": None,
        "metacritic_url": None,
        "steam_review_desc": "Estimación estándar",
        "steam_positive_pct": None,
        "total_reviews": None,
        "genres": ["PC Gaming"],
        "source": "Perfil estimado",
        "minimum": RequirementTier(
            cpu_text="Intel Core i5-8400 / AMD Ryzen 5 2600",
            gpu_text="NVIDIA GTX 1060 6GB / AMD RX 580 8GB",
            ram_text="8 GB RAM",
            storage_text="60 GB",
            os_text="Windows 10 64-bit",
            cpu_score=40,
            gpu_score=40,
            ram_gb=8,
            vram_gb=6,
            storage_gb=60,
        ),
        "recommended": RequirementTier(
            cpu_text="Intel Core i5-12400 / AMD Ryzen 5 5600",
            gpu_text="NVIDIA RTX 3060 / AMD RX 6600 XT",
            ram_text="16 GB RAM",
            storage_text="60 GB SSD",
            os_text="Windows 10/11 64-bit",
            cpu_score=60,
            gpu_score=62,
            ram_gb=16,
            vram_gb=8,
            storage_gb=60,
        ),
    }


def _infer_socket(name: str) -> str | None:
    u = name.upper()
    if "AM5" in u or "B650" in u or "B850" in u or "7600" in u or "9600" in u or "7800X3D" in u:
        return "AM5"
    if "LGA1700" in u or "1700" in u or "H610" in u or "B760" in u or "14100" in u or "12400" in u or "14400" in u or "12700" in u:
        return "LGA1700"
    if "AM4" in u or "B450" in u or "B550" in u or "4500" in u or "5700" in u or "5600" in u:
        return "AM4"
    return None


def _infer_ram_type(name: str) -> str | None:
    u = name.upper()
    if "DDR5" in u or "AM5" in u or "B650" in u:
        return "DDR5"
    if "DDR4" in u or "AM4" in u or "B450" in u or "B550" in u or "H610" in u:
        return "DDR4"
    return None


def extract_build_spec(db: Session, build_payload: dict[str, Any]) -> HardwareSpec:
    """Resolve product IDs against PostgreSQL and extract normalized hardware specs."""

    def _get_name(id_key: str, name_key: str) -> str:
        pid = build_payload.get(id_key)
        if pid:
            prod = db.query(Product).filter(Product.id == pid, Product.is_active.is_(True)).first()
            if prod:
                return prod.name
        return str(build_payload.get(name_key) or "").strip()

    cpu_name = _get_name("cpu_id", "cpu_name")
    gpu_name = _get_name("gpu_id", "gpu_name")
    ram_name = _get_name("ram_id", "ram_name")
    mother_name = _get_name("motherboard_id", "motherboard_name")
    psu_name = _get_name("psu_id", "psu_name")

    storage_names: list[str] = []
    for sid in build_payload.get("storage_ids") or []:
        prod = db.query(Product).filter(Product.id == sid, Product.is_active.is_(True)).first()
        if prod:
            storage_names.append(prod.name)
    for sname in build_payload.get("storage_names") or []:
        if sname:
            storage_names.append(str(sname))

    cpu_score = _score_cpu_text(cpu_name) if cpu_name else 0
    cpu_socket = _infer_socket(cpu_name) if cpu_name else None
    mother_socket = _infer_socket(mother_name) if mother_name else cpu_socket
    mother_ram_type = _infer_ram_type(mother_name) if mother_name else None

    cpu_upper = cpu_name.upper()
    has_igpu = bool(cpu_name) and not any(
        x in cpu_upper for x in ("4500", "5700X", "14100F", "12400F", "14400F")
    )

    if gpu_name:
        gpu_score, gpu_vram_gb = _score_gpu_text(gpu_name)
    elif has_igpu:
        gpu_name_resolved = f"Gráficos integrados ({cpu_name})"
        gpu_score, gpu_vram_gb = 18, 2
        gpu_name = gpu_name_resolved
    else:
        gpu_score, gpu_vram_gb = 0, 0

    ram_gb = _extract_ram_gb(ram_name) if ram_name else 0
    ram_type = _infer_ram_type(ram_name) if ram_name else mother_ram_type

    storage_gb = sum(_extract_storage_gb(s) for s in storage_names)
    has_ssd = any("SSD" in s.upper() or "NVME" in s.upper() or "M.2" in s.upper() for s in storage_names)

    psu_match = re.search(r"(\d{3,4})\s*W", psu_name.upper()) if psu_name else None
    psu_watts = int(psu_match.group(1)) if psu_match else 0

    return HardwareSpec(
        cpu_name=cpu_name or "Sin seleccionar",
        cpu_score=cpu_score,
        cpu_socket=cpu_socket,
        has_igpu=has_igpu,
        gpu_name=gpu_name or "Sin placa de video dedicada",
        gpu_score=gpu_score,
        gpu_vram_gb=gpu_vram_gb,
        ram_gb=ram_gb,
        ram_type=ram_type,
        storage_gb=storage_gb,
        has_ssd=has_ssd,
        psu_watts=psu_watts,
        motherboard_socket=mother_socket,
        motherboard_ram_type=mother_ram_type,
    )


def _find_upgrade_suggestions(
    db: Session,
    spec: HardwareSpec,
    min_req: RequirementTier,
    rec_req: RequirementTier | None,
    checks: dict[str, str],
) -> list[dict[str, Any]]:
    """Query active in-stock catalog products to suggest compatible upgrades."""
    suggestions: list[dict[str, Any]] = []
    active_products = db.query(Product).filter(Product.is_active.is_(True), Product.stock > 0).all()

    target_gpu_score = rec_req.gpu_score if rec_req else min_req.gpu_score + 10
    target_cpu_score = rec_req.cpu_score if rec_req else min_req.cpu_score + 10
    target_ram_gb = rec_req.ram_gb if rec_req else min_req.ram_gb

    # 1. GPU suggestions if insufficient or missing (or only meets minimum when rec is higher)
    if checks["gpu"] in ("insufficient", "missing"):
        gpus = [p for p in active_products if p.category == "Placas de Video"]
        scored_gpus: list[tuple[int, Product]] = []
        for g in gpus:
            g_score, g_vram = _score_gpu_text(g.name)
            if g_score >= min_req.gpu_score and g_vram >= min_req.vram_gb:
                scored_gpus.append((g_score, g))
        scored_gpus.sort(key=lambda pair: (0 if pair[0] >= target_gpu_score else 1, float(pair[1].price)))
        for g_score, g in scored_gpus[:2]:
            suggestions.append(
                {
                    "slot": "gpu",
                    "product_id": g.id,
                    "name": g.name,
                    "price": float(g.price),
                    "image_url": g.image_url,
                    "category": g.category,
                    "priority": "required",
                    "reason": (
                        f"Tu GPU actual no alcanza el mínimo ({min_req.gpu_text}). "
                        f"Esta placa supera los requisitos para jugar fluido."
                    ),
                }
            )

    # 2. CPU suggestions if insufficient or missing (respecting motherboard socket if selected)
    if checks["cpu"] in ("insufficient", "missing"):
        cpus = [p for p in active_products if p.category == "Procesadores"]
        scored_cpus: list[tuple[int, Product]] = []
        for c in cpus:
            c_socket = _infer_socket(c.name)
            if spec.motherboard_socket and c_socket and c_socket != spec.motherboard_socket:
                continue
            c_score = _score_cpu_text(c.name)
            if c_score >= min_req.cpu_score:
                scored_cpus.append((c_score, c))
        scored_cpus.sort(key=lambda pair: (0 if pair[0] >= target_cpu_score else 1, float(pair[1].price)))
        for _, c in scored_cpus[:2]:
            suggestions.append(
                {
                    "slot": "cpu",
                    "product_id": c.id,
                    "name": c.name,
                    "price": float(c.price),
                    "image_url": c.image_url,
                    "category": c.category,
                    "priority": "required",
                    "reason": (
                        f"El procesador actual está por debajo del mínimo ({min_req.cpu_text}). "
                        f"Compatible con tu socket {spec.motherboard_socket or 'actual'}."
                    ),
                }
            )

    # 3. RAM suggestions if insufficient or missing (respecting DDR4/DDR5)
    if checks["ram"] in ("insufficient", "missing"):
        rams = [p for p in active_products if p.category == "Memorias RAM"]
        compat_rams: list[tuple[int, Product]] = []
        for r in rams:
            r_type = _infer_ram_type(r.name)
            if spec.motherboard_ram_type and r_type and r_type != spec.motherboard_ram_type:
                continue
            r_gb = _extract_ram_gb(r.name)
            if r_gb >= min_req.ram_gb:
                compat_rams.append((r_gb, r))
        compat_rams.sort(key=lambda pair: (0 if pair[0] >= target_ram_gb else 1, float(pair[1].price)))
        for _, r in compat_rams[:2]:
            suggestions.append(
                {
                    "slot": "ram",
                    "product_id": r.id,
                    "name": r.name,
                    "price": float(r.price),
                    "image_url": r.image_url,
                    "category": r.category,
                    "priority": "required",
                    "reason": f"El juego exige al menos {min_req.ram_gb} GB de RAM ({spec.motherboard_ram_type or 'DDR4/DDR5'}).",
                }
            )

    # 4. Storage suggestions if insufficient or missing
    if checks["storage"] in ("insufficient", "missing"):
        drives = [p for p in active_products if p.category == "Almacenamiento"]
        valid_drives: list[tuple[int, Product]] = []
        for d in drives:
            d_gb = _extract_storage_gb(d.name)
            if d_gb >= min_req.storage_gb:
                valid_drives.append((d_gb, d))
        valid_drives.sort(key=lambda pair: (0 if "SSD" in pair[1].name.upper() else 1, float(pair[1].price)))
        for _, d in valid_drives[:2]:
            suggestions.append(
                {
                    "slot": "storage",
                    "product_id": d.id,
                    "name": d.name,
                    "price": float(d.price),
                    "image_url": d.image_url,
                    "category": d.category,
                    "priority": "required",
                    "reason": f"Necesitás al menos {min_req.storage_gb} GB disponibles para instalar el juego.",
                }
            )

    return suggestions


def analyze_build_against_game(
    db: Session,
    build_payload: dict[str, Any],
    game_query: str | None = None,
    steam_app_id: int | None = None,
) -> dict[str, Any]:
    """Compare a PC build against a game's Steam/review requirements and suggest upgrades."""
    spec = extract_build_spec(db, build_payload)
    game = fetch_game_requirements(game_query=game_query, steam_app_id=steam_app_id)

    min_req: RequirementTier = game["minimum"]
    rec_req: RequirementTier | None = game["recommended"]

    def _eval_metric(actual: int, minimum: int, recommended: int | None) -> str:
        if actual <= 0:
            return "missing"
        if actual < minimum:
            return "insufficient"
        if recommended is not None and actual >= recommended:
            return "optimal"
        return "meets_minimum"

    cpu_status = _eval_metric(spec.cpu_score, min_req.cpu_score, rec_req.cpu_score if rec_req else None)
    gpu_status = _eval_metric(spec.gpu_score, min_req.gpu_score, rec_req.gpu_score if rec_req else None)
    if spec.gpu_score > 0 and spec.gpu_vram_gb < min_req.vram_gb and gpu_status != "insufficient":
        gpu_status = "insufficient"

    ram_status = _eval_metric(spec.ram_gb, min_req.ram_gb, rec_req.ram_gb if rec_req else None)
    storage_status = _eval_metric(spec.storage_gb, min_req.storage_gb, rec_req.storage_gb if rec_req else None)

    checks = {
        "cpu": cpu_status,
        "gpu": gpu_status,
        "ram": ram_status,
        "storage": storage_status,
    }

    has_failure = any(s in ("insufficient", "missing") for s in checks.values())
    all_optimal = all(s == "optimal" for s in checks.values())

    if has_failure:
        verdict = "NO_CUMPLE"
        verdict_title = "No cumple los requisitos mínimos"
        verdict_summary = (
            "Tu PC armada tiene cuellos de botella o componentes faltantes para este juego. "
            "Te sugerimos cambiar los componentes marcados abajo."
        )
    elif all_optimal:
        verdict = "EXCELENTE"
        verdict_title = "¡Supera los requisitos recomendados!"
        verdict_summary = (
            "Tu PC está sobrada para correr este título en gráficos altos/ultra con excelente fluidez."
        )
    else:
        verdict = "APTO_MINIMO"
        verdict_title = "Cumple los requisitos mínimos"
        verdict_summary = (
            "Podés jugar este título sin problemas, aunque en calidad media/baja respecto al recomendado."
        )

    # Estimate 1080p FPS based on bottleneck between CPU and GPU
    bottleneck_score = min(spec.cpu_score, spec.gpu_score)
    if has_failure:
        fps_1080p = "15 - 30 FPS (inestable / no inicia)" if spec.gpu_score > 0 and spec.ram_gb > 0 else "No ejecutable"
    elif bottleneck_score >= (rec_req.gpu_score if rec_req else 65) + 15:
        fps_1080p = "100 - 144+ FPS (Alto / Ultra)"
    elif bottleneck_score >= (rec_req.gpu_score if rec_req else 60):
        fps_1080p = "60 - 95 FPS (Alto)"
    else:
        fps_1080p = "35 - 55 FPS (Bajo / Medio)"

    # Overall score 0..100
    ratios = [
        min(100, round((spec.cpu_score / max(1, min_req.cpu_score)) * 75)),
        min(100, round((spec.gpu_score / max(1, min_req.gpu_score)) * 75)),
        min(100, round((spec.ram_gb / max(1, min_req.ram_gb)) * 75)),
        min(100, round((spec.storage_gb / max(1, min_req.storage_gb)) * 75)),
    ]
    overall_score = round(sum(ratios) / len(ratios))

    suggestions = _find_upgrade_suggestions(db, spec, min_req, rec_req, checks)

    return {
        "game": {
            "app_id": game["app_id"],
            "name": game["name"],
            "header_image": game["header_image"],
            "steam_url": game["steam_url"],
            "metacritic_score": game["metacritic_score"],
            "metacritic_url": game["metacritic_url"],
            "steam_review_desc": game["steam_review_desc"],
            "steam_positive_pct": game["steam_positive_pct"],
            "total_reviews": game["total_reviews"],
            "genres": game["genres"],
            "source": game["source"],
            "minimum": min_req.__dict__,
            "recommended": rec_req.__dict__ if rec_req else None,
        },
        "build_summary": {
            "cpu_name": spec.cpu_name,
            "gpu_name": spec.gpu_name,
            "ram_gb": spec.ram_gb,
            "storage_gb": spec.storage_gb,
            "psu_watts": spec.psu_watts,
        },
        "verdict": verdict,
        "verdict_title": verdict_title,
        "verdict_summary": verdict_summary,
        "overall_score": overall_score,
        "estimated_fps_1080p": fps_1080p,
        "checks": [
            {
                "component": "Procesador (CPU)",
                "slot": "cpu",
                "status": cpu_status,
                "user_value": spec.cpu_name,
                "required_min": min_req.cpu_text,
                "required_rec": rec_req.cpu_text if rec_req else None,
            },
            {
                "component": "Placa de Video (GPU)",
                "slot": "gpu",
                "status": gpu_status,
                "user_value": f"{spec.gpu_name} ({spec.gpu_vram_gb}GB VRAM)" if spec.gpu_score > 0 else spec.gpu_name,
                "required_min": min_req.gpu_text,
                "required_rec": rec_req.gpu_text if rec_req else None,
            },
            {
                "component": "Memoria RAM",
                "slot": "ram",
                "status": ram_status,
                "user_value": f"{spec.ram_gb} GB" if spec.ram_gb > 0 else "Sin seleccionar",
                "required_min": min_req.ram_text,
                "required_rec": rec_req.ram_text if rec_req else None,
            },
            {
                "component": "Almacenamiento",
                "slot": "storage",
                "status": storage_status,
                "user_value": f"{spec.storage_gb} GB {'SSD' if spec.has_ssd else 'HDD'}" if spec.storage_gb > 0 else "Sin seleccionar",
                "required_min": min_req.storage_text,
                "required_rec": rec_req.storage_text if rec_req else None,
            },
        ],
        "suggestions": suggestions,
    }
