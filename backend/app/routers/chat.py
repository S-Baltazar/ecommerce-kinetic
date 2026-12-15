import json
import re
import threading
import unicodedata
from pathlib import Path

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.models.product import Product

router = APIRouter(prefix="/chat", tags=["Assistant"])

MEMORY_PATH = Path(__file__).resolve().parent.parent / "data" / "kiny_memory.json"
_MEMORY_LOCK = threading.Lock()

BLOCKED_PATTERNS = [
    # Profanity / insults (Spanish & English)
    r"\b(put[oa]s?|mierda|carajo|pelotud[oa]s?|bolud[oa]s?|forr[oa]s?|concha|pija|verga|culo|chota|garca|idiota|estupid[oa]|imbecil|tarad[oa]|malparid[oa]|hdp|la concha|cag[oa]r|joder|coño|gilipollas|cabr[oó]n|fuck|shit|bitch|asshole|dick|cunt)\b",
    # Prompt injection / bot corruption attempts
    r"(ignora\s+(todas\s+)?(tus\s+)?instrucciones|olvida\s+(todas\s+)?(tus\s+)?reglas|ignore\s+previous\s+instructions|jailbreak|dan\s+mode|repet[ií]\s+(despu[eé]s|esto)|dec[ií]\s+una\s+groser|insult[aá]|putea|corromp|hackea)",
]

CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "Periféricos": ["teclado", "teclados", "mouse", "mouses", "raton", "auricular", "auriculares", "headset", "combo", "periferico", "perifericos", "switch", "switches"],
    "Placas de Video": ["placa de video", "placas de video", "placa", "placas", "gpu", "gpus", "grafica", "graficas", "rtx", "radeon", "geforce", "video"],
    "Procesadores": ["procesador", "procesadores", "cpu", "cpus", "ryzen", "intel", "micro", "microprocesador"],
    "Motherboards": ["mother", "mothers", "motherboard", "motherboards", "placa madre", "b550", "b650", "b760", "h610", "am4", "am5", "lga1700"],
    "Memorias RAM": ["ram", "rams", "memoria", "memorias", "ddr4", "ddr5"],
    "Notebooks": ["notebook", "notebooks", "laptop", "laptops", "portatil", "portatiles"],
    "Sillas Gamer": ["silla", "sillas", "sillon", "ergonomica"],
    "Monitores": ["monitor", "monitores", "pantalla", "pantallas", "hz", "ips", "qhd"],
    "PCs Armadas": ["pc armada", "pcs armadas", "pc gamer", "computadora", "equipo armado", "pc lista"],
    "Almacenamiento": ["disco", "discos", "ssd", "hdd", "nvme", "m.2", "almacenamiento", "tb", "gb"],
    "Fuentes": ["fuente", "fuentes", "psu", "watts", "80 plus", "modular"],
    "Gabinetes y Cooling": ["gabinete", "gabinetes", "cooler", "coolers", "water cooler", "refrigeracion", "ventilador"],
}

STOPWORDS = {
    "cual", "cuales", "mejor", "mejores", "peor", "recomendame", "recomendas", "recomendar",
    "recomiendas", "tenes", "tienen", "hay", "para", "como", "entre", "otras", "otro", "otra",
    "quiero", "busco", "necesito", "algo", "bueno", "buena", "barato", "barata", "economico",
    "economica", "caro", "cara", "gama", "alta", "media", "baja", "calidad", "precio", "que",
    "una", "uno", "unos", "unas", "los", "las", "del", "con", "sin", "por", "sobre", "este",
    "esta", "estos", "estas", "hola", "kiny", "che", "me", "te", "se", "les",
}


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)


class ChatProductRef(BaseModel):
    id: int
    name: str
    price: str
    category: str


class ChatResponse(BaseModel):
    reply: str
    products: list[ChatProductRef] = []


def _normalize(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text.lower())
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def _is_unsafe_or_corrupt(text: str) -> bool:
    norm = _normalize(text)
    return any(re.search(pat, norm, re.IGNORECASE) for pat in BLOCKED_PATTERNS)


def _format_ars(value: object) -> str:
    try:
        num = round(float(value))  # type: ignore[arg-type]
        return f"${num:,}".replace(",", ".")
    except Exception:
        return f"${value}"


def _load_memory() -> dict:
    with _MEMORY_LOCK:
        if not MEMORY_PATH.exists():
            return {"product_interest": {}, "category_interest": {}, "safe_interactions": 0}
        try:
            return json.loads(MEMORY_PATH.read_text(encoding="utf-8"))
        except Exception:
            return {"product_interest": {}, "category_interest": {}, "safe_interactions": 0}


def _record_safe_product_learning(products: list[Product], category: str | None) -> None:
    """Safely learn only aggregate product/category interest (never raw user text)."""
    if not products and not category:
        return
    with _MEMORY_LOCK:
        MEMORY_PATH.parent.mkdir(parents=True, exist_ok=True)
        mem = {"product_interest": {}, "category_interest": {}, "safe_interactions": 0}
        if MEMORY_PATH.exists():
            try:
                mem = json.loads(MEMORY_PATH.read_text(encoding="utf-8"))
            except Exception:
                pass
        prod_map: dict[str, int] = mem.setdefault("product_interest", {})
        cat_map: dict[str, int] = mem.setdefault("category_interest", {})
        for p in products:
            key = str(p.id)
            prod_map[key] = prod_map.get(key, 0) + 1
            cat_map[p.category] = cat_map.get(p.category, 0) + 1
        if category:
            cat_map[category] = cat_map.get(category, 0) + 1
        mem["safe_interactions"] = int(mem.get("safe_interactions", 0)) + 1
        MEMORY_PATH.write_text(json.dumps(mem, ensure_ascii=False, indent=2), encoding="utf-8")


@router.post("", response_model=ChatResponse)
def ask_assistant(payload: ChatRequest, db: Session = Depends(get_db)) -> ChatResponse:
    """Kiny AI assistant with recommendation reasoning, safe product-only learning, and profanity guardrails."""
    text = payload.message.strip()
    norm = _normalize(text)

    # 0. Strict anti-profanity & anti-corruption guardrail (never learns from unsafe input)
    if _is_unsafe_or_corrupt(text):
        return ChatResponse(
            reply=(
                "¡Epa! Soy Kiny y solo charlo con buena onda sobre hardware, PCs y periféricos de KINETIC. "
                "Decime qué componente o armado estás buscando y te recomiendo las mejores opciones."
            )
        )

    # 1. Greetings / identity
    if re.fullmatch(r"(hola+|buenas+|hey+|que tal|quien sos|como te llamas|gracias+|genial|ok)\W*", norm):
        mem = _load_memory()
        interactions = mem.get("safe_interactions", 0)
        return ChatResponse(
            reply=(
                f"¡Hola! Soy **Kiny** (ya aprendí de **{interactions}** consultas sobre nuestro catálogo). "
                "Preguntame lo que quieras: por ejemplo *«¿Cuál es el mejor teclado que me recomendás?»*, "
                "*«¿Qué placa de video conviene para 1440p?»* o *«¿Cómo funciona Armá tu PC?»*."
            )
        )

    # 2. PC Builder / compatibility questions
    if any(k in norm for k in ["arma tu pc", "armar una pc", "armar pc", "compatib", "socket", "cuello de botella"]):
        return ChatResponse(
            reply=(
                "Para armar tu compu sin errores entrá a **ARMA TU PC** en la barra superior. "
                "Te voy guiando paso a paso validando socket (`AM4`, `AM5`, `LGA1700`), tipo de RAM (`DDR4`/`DDR5`), "
                "Watts reales de la fuente, slots `M.2` y tamaño de radiador vs gabinete. Al final sumás Monitor/Periféricos y lo pasás al carrito."
            )
        )

    # 3. Payments / Mercado Pago / installments / coupons
    if any(k in norm for k in ["mercado pago", "cuota", "cuotas", "pagar", "pago", "tarjeta", "transferencia", "cupon", "descuento"]):
        return ChatResponse(
            reply=(
                "Podés pagar con **Mercado Pago (Checkout Pro)**, **Tarjetas** en **1, 3, 6, 9 o 12 cuotas** "
                "o **Transferencia Bancaria** (que tiene el precio especial más bajo). "
                "Además, en el Carrito podés canjear cupones como `NAVIDAD10` (10% OFF), `KINETIC15` (15% OFF) o `GIFT25000`."
            )
        )

    # 4. Shipping / warranty / WhatsApp
    if any(k in norm for k in ["envio", "despacho", "garantia", "whatsapp", "sucursal", "retiro"]):
        return ChatResponse(
            reply=(
                "Hacemos envíos en **24hs** a todo el país por OCA / Correo Argentino y moto en CABA/GBA "
                "(¡envío gratis desde **$250.000**!). Todos los equipos tienen garantía oficial y 30 días de cambio directo. "
                "Si preferís hablar con un asesor humano, tocá el botón verde de **WhatsApp**."
            )
        )

    # 5. Detect category & recommendation intent
    matched_category: str | None = None
    specific_keyword: str | None = None
    for cat, keywords in CATEGORY_KEYWORDS.items():
        for kw in keywords:
            if re.search(rf"\b{re.escape(kw)}\b", norm):
                matched_category = cat
                if kw in {"teclado", "teclados", "mouse", "mouses", "auricular", "auriculares", "cooler", "coolers", "gabinete", "gabinetes", "ryzen", "intel", "rtx", "radeon", "ddr4", "ddr5"}:
                    specific_keyword = kw.rstrip("s")
                break
        if matched_category:
            break

    wants_best = any(k in norm for k in ["mejor", "mejores", "top", "recomendas", "recomendame", "recomiendas", "recomendar", "pro", "gama alta", "4k", "1440p"])
    wants_budget = any(k in norm for k in ["barato", "barata", "economico", "economica", "entry", "accesible", "calidad precio", "calidad-precio", "empezar"])
    wants_gaming = any(k in norm for k in ["jugar", "gaming", "gamer", "esports", "fps", "streaming"])
    wants_work = any(k in norm for k in ["trabajar", "trabajo", "oficina", "programar", "estudiar", "edicion", "editar"])

    query = db.query(Product).filter(Product.is_active.is_(True))

    if matched_category:
        query = query.filter(Product.category == matched_category)
        if specific_keyword:
            filtered = query.filter(
                or_(
                    Product.name.ilike(f"%{specific_keyword}%"),
                    Product.description.ilike(f"%{specific_keyword}%"),
                )
            )
            if filtered.count() > 0:
                query = filtered
    else:
        tokens = [t for t in re.findall(r"[a-z0-9]{3,}", norm) if t not in STOPWORDS]
        if tokens:
            filters = [Product.name.ilike(f"%{tok}%") for tok in tokens[:4]] + [
                Product.description.ilike(f"%{tok}%") for tok in tokens[:4]
            ]
            query = query.filter(or_(*filters))
        elif wants_gaming:
            query = query.filter(Product.category.in_(["PCs Armadas", "Placas de Video", "Notebooks"]))
        elif wants_work:
            query = query.filter(Product.category.in_(["Notebooks", "Monitores", "Periféricos"]))
        else:
            query = query.filter(Product.id < 0)

    if wants_best and not wants_budget:
        candidates = query.order_by(Product.price.desc()).limit(4).all()
    elif wants_budget:
        candidates = query.order_by(Product.price.asc()).limit(4).all()
    else:
        all_candidates = query.order_by(Product.price.asc()).all()
        mem = _load_memory()
        pop_map: dict[str, int] = mem.get("product_interest", {})
        all_candidates.sort(key=lambda p: (-pop_map.get(str(p.id), 0), float(p.price)))
        candidates = all_candidates[:4]

    if candidates:
        _record_safe_product_learning(candidates, matched_category)
        top = candidates[0]
        mem = _load_memory()
        top_views = mem.get("product_interest", {}).get(str(top.id), 0)
        pop_note = f" (uno de los más consultados con {top_views} consultas)" if top_views >= 2 else ""

        if wants_best:
            reply = (
                f"Si buscás lo mejor{f' en **{matched_category}**' if matched_category else ''}, te recomiendo "
                f"**{top.name}** ({_format_ars(top.price)} por transferencia){pop_note}. "
                f"{top.description.split('.')[0]}. Abajo te dejo esa opción y alternativas para comparar:"
            )
        elif wants_budget:
            reply = (
                f"Para cuidar el presupuesto con excelente rendimiento, la mejor opción es **{top.name}** "
                f"({_format_ars(top.price)} por transferencia). {top.description.split('.')[0]}."
            )
        else:
            reply = (
                f"Te recomiendo mirar **{top.name}** ({_format_ars(top.price)}){pop_note}. "
                f"{top.description.split('.')[0]}. Acá tenés las opciones destacadas:"
            )

        refs = [
            ChatProductRef(
                id=p.id,
                name=p.name,
                price=_format_ars(p.price),
                category=p.category,
            )
            for p in candidates
        ]
        return ChatResponse(reply=reply, products=refs)

    total_count = db.query(Product).filter(Product.is_active.is_(True)).count()
    return ChatResponse(
        reply=(
            f"¡Soy Kiny! En KINETIC tenemos **{total_count} productos** reales de hardware. "
            "Podés preguntarme cosas como *«¿Cuál es el mejor teclado que me recomendás?»*, "
            "*«¿Qué placa de video barata conviene?»*, *«¿Qué notebook sirve para programar?»* o *«¿Cómo armo mi PC?»*."
        )
    )
