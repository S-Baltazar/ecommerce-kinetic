import re
from typing import Any

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.product import Product
from app.services.rag_service import get_rag_service

COUPONS: dict[str, dict[str, Any]] = {
    "NAVIDAD10": {"type": "percent", "value": 10, "label": "10% OFF"},
    "KINETIC15": {"type": "percent", "value": 15, "label": "15% OFF"},
    "GIFT25000": {"type": "fixed", "value": 25000, "label": "$25.000 OFF"},
}

FREE_SHIPPING_THRESHOLD = 250_000.0
STANDARD_SHIPPING_ARS = 12_500.0


def format_ars(value: float | int) -> str:
    return f"${round(float(value)):,}".replace(",", ".")


def _product_to_dict(p: Product) -> dict[str, Any]:
    return {
        "id": p.id,
        "name": p.name,
        "category": p.category,
        "price_ars": float(p.price),
        "price_formatted": format_ars(float(p.price)),
        "stock": p.stock,
        "description": p.description,
    }


def tool_search_products(
    db: Session,
    query: str = "",
    category: str | None = None,
    max_price: float | None = None,
    min_price: float | None = None,
    sort_by: str = "relevance",
    limit: int = 5,
) -> dict[str, Any]:
    """Search active store products with optional category and budget filters."""
    q = db.query(Product).filter(Product.is_active.is_(True), Product.stock > 0)
    if category:
        q = q.filter(Product.category.ilike(f"%{category}%"))
    if max_price is not None:
        q = q.filter(Product.price <= max_price)
    if min_price is not None:
        q = q.filter(Product.price >= min_price)

    tokens = [t for t in re.findall(r"[a-zA-Z0-9]{2,}", query) if len(t) >= 2]
    if tokens:
        filters = [Product.name.ilike(f"%{tok}%") for tok in tokens[:5]] + [
            Product.description.ilike(f"%{tok}%") for tok in tokens[:5]
        ]
        filtered = q.filter(or_(*filters))
        if filtered.count() > 0:
            q = filtered

    if sort_by == "price_asc":
        q = q.order_by(Product.price.asc())
    elif sort_by == "price_desc":
        q = q.order_by(Product.price.desc())
    else:
        q = q.order_by(Product.price.asc())

    items = q.limit(max(1, min(limit, 10))).all()
    return {
        "count": len(items),
        "products": [_product_to_dict(p) for p in items],
    }


def tool_search_technical_manuals(
    query: str,
    category: str | None = None,
    top_k: int = 3,
) -> dict[str, Any]:
    """RAG search over hardware technical manuals for detailed specs."""
    rag = get_rag_service()
    hits = rag.search(query=query, category=category, top_k=max(1, min(top_k, 5)))
    return {
        "count": len(hits),
        "manuals": hits,
    }


def tool_check_pc_compatibility(
    cpu_name: str = "",
    motherboard_name: str = "",
    ram_name: str = "",
    gpu_name: str = "",
    psu_name: str = "",
) -> dict[str, Any]:
    """Validate socket (AM4/AM5/LGA1700), RAM (DDR4/DDR5), and PSU wattage."""
    issues: list[str] = []
    notes: list[str] = []

    cpu_l = cpu_name.lower()
    mobo_l = motherboard_name.lower()
    ram_l = ram_name.lower()
    gpu_l = gpu_name.lower()
    psu_l = psu_name.lower()

    cpu_socket = None
    if any(k in cpu_l for k in ["7600", "9600", "7940", "am5", "ryzen 7000", "ryzen 9000"]):
        cpu_socket = "AM5"
    elif any(k in cpu_l for k in ["4500", "5600", "5700", "am4"]):
        cpu_socket = "AM4"
    elif any(k in cpu_l for k in ["12450", "13420", "14400", "i5-", "i7-", "lga1700"]):
        cpu_socket = "LGA1700"

    mobo_socket = None
    if any(k in mobo_l for k in ["b650", "b850", "x670", "am5"]):
        mobo_socket = "AM5"
    elif any(k in mobo_l for k in ["b550", "a520", "b450", "am4"]):
        mobo_socket = "AM4"
    elif any(k in mobo_l for k in ["h610", "b760", "z790", "lga1700"]):
        mobo_socket = "LGA1700"

    if cpu_socket and mobo_socket and cpu_socket != mobo_socket:
        issues.append(f"Incompatibilidad de socket: CPU es {cpu_socket} y Motherboard es {mobo_socket}.")

    if cpu_socket == "AM5" and "ddr4" in ram_l:
        issues.append("AM5 requiere memoria RAM DDR5; DDR4 no es compatible.")
    if cpu_socket == "AM4" and "ddr5" in ram_l:
        issues.append("AM4 solo soporta memoria RAM DDR4; DDR5 no es compatible.")

    # PSU wattage check
    recommended_watts = 450
    if "5080" in gpu_l:
        recommended_watts = 850
    elif "5060" in gpu_l or "4060" in gpu_l:
        recommended_watts = 550
    elif "3050" in gpu_l or "4050" in gpu_l:
        recommended_watts = 500

    psu_match = re.search(r"(\d{3,4})\s*w", psu_l)
    if psu_match:
        psu_watts = int(psu_match.group(1))
        if psu_watts < recommended_watts:
            issues.append(
                f"Fuente de {psu_watts}W insuficiente para {gpu_name or 'esta GPU'}; se recomiendan al menos {recommended_watts}W 80 Plus."
            )
    elif gpu_name:
        notes.append(f"Para {gpu_name} se recomienda una fuente de al menos {recommended_watts}W reales 80 Plus.")

    if any(k in cpu_l for k in ["5700x", "9600x"]):
        notes.append("Este procesador NO incluye cooler de fábrica; recordá sumar un disipador torre o watercooler.")

    return {
        "compatible": len(issues) == 0,
        "issues": issues,
        "notes": notes,
        "recommended_psu_watts": recommended_watts,
    }


def tool_create_quote(
    db: Session,
    budget_ars: float | None = None,
    use_case: str = "general",
    product_ids: list[int] | None = None,
    coupon_code: str | None = None,
    installments: int = 1,
) -> dict[str, Any]:
    """Build an itemized hardware quote with real catalog prices, discounts, shipping, and installments."""
    selected: list[Product] = []

    if product_ids:
        selected = (
            db.query(Product)
            .filter(Product.id.in_(product_ids), Product.is_active.is_(True), Product.stock > 0)
            .all()
        )
    else:
        all_active = (
            db.query(Product)
            .filter(Product.is_active.is_(True), Product.stock > 0)
            .order_by(Product.price.asc())
            .all()
        )
        uc = use_case.lower()
        target_cats: list[str]
        if any(k in uc for k in ["notebook", "laptop", "portatil", "programar", "estudiar"]):
            target_cats = ["Notebooks", "Periféricos"]
        elif any(k in uc for k in ["periferico", "teclado", "mouse", "silla", "setup"]):
            target_cats = ["Periféricos", "Sillas Gamer", "Monitores"]
        elif any(k in uc for k in ["gpu", "placa", "video", "upgrade"]):
            target_cats = ["Placas de Video", "Fuentes"]
        else:
            target_cats = ["PCs Armadas", "Monitores", "Periféricos"]

        remaining = float(budget_ars) if budget_ars and budget_ars > 0 else float("inf")
        # Pick primary item first, then accessories if budget allows
        for cat in target_cats:
            cat_items = [p for p in all_active if p.category == cat and float(p.price) <= remaining]
            if not cat_items and not selected and budget_ars:
                # Fallback to cheapest item in category if budget is tight
                cat_items = [p for p in all_active if p.category == cat]
            if cat_items:
                # Choose best item within budget
                pick = cat_items[-1] if budget_ars else cat_items[0]
                if float(pick.price) <= remaining or not selected:
                    selected.append(pick)
                    remaining -= float(pick.price)
            if budget_ars and remaining < 40_000:
                break

    if not selected:
        return {
            "success": False,
            "error": "No encontré productos activos con stock que coincidan con los parámetros de la cotización.",
        }

    items = [
        {
            "id": p.id,
            "name": p.name,
            "category": p.category,
            "quantity": 1,
            "unit_price_ars": float(p.price),
            "unit_price_formatted": format_ars(float(p.price)),
            "stock": p.stock,
        }
        for p in selected
    ]
    subtotal = sum(float(p.price) for p in selected)

    discount_ars = 0.0
    applied_coupon = None
    if coupon_code:
        code_up = coupon_code.strip().upper()
        if code_up in COUPONS:
            c = COUPONS[code_up]
            if c["type"] == "percent":
                discount_ars = round(subtotal * (c["value"] / 100.0), 2)
            else:
                discount_ars = min(subtotal, float(c["value"]))
            applied_coupon = f"{code_up} ({c['label']})"

    net_total = max(0.0, subtotal - discount_ars)
    shipping_ars = 0.0 if net_total >= FREE_SHIPPING_THRESHOLD else STANDARD_SHIPPING_ARS
    transfer_total = net_total + shipping_ars

    valid_installments = installments if installments in {1, 3, 6, 9, 12} else 6
    surcharge_rate = 0.0 if valid_installments <= 6 else (0.12 if valid_installments == 9 else 0.18)
    card_total = round(transfer_total * (1.0 + surcharge_rate), 2)
    monthly_installment = round(card_total / valid_installments, 2)

    return {
        "success": True,
        "use_case": use_case,
        "items": items,
        "subtotal_ars": subtotal,
        "subtotal_formatted": format_ars(subtotal),
        "coupon_applied": applied_coupon,
        "discount_ars": discount_ars,
        "discount_formatted": format_ars(discount_ars),
        "shipping_ars": shipping_ars,
        "shipping_formatted": "Gratis" if shipping_ars == 0 else format_ars(shipping_ars),
        "transfer_total_ars": transfer_total,
        "transfer_total_formatted": format_ars(transfer_total),
        "installments": valid_installments,
        "card_total_ars": card_total,
        "card_total_formatted": format_ars(card_total),
        "monthly_installment_formatted": format_ars(monthly_installment),
    }


def tool_get_store_policies(topic: str = "all") -> dict[str, Any]:
    """Return KINETIC store policies for payments, coupons, shipping, and warranty."""
    return {
        "topic": topic,
        "payments": "Mercado Pago (Checkout Pro), Tarjetas de crédito/débito en 1, 3, 6 cuotas sin interés (9/12 con recargo) o Transferencia Bancaria al alias SOBRA.MOLETA.ARQ.",
        "coupons": ["NAVIDAD10 (10% OFF)", "KINETIC15 (15% OFF)", "GIFT25000 ($25.000 OFF)"],
        "shipping": "Envíos en 24hs a todo el país por OCA/Correo Argentino y moto en CABA/GBA. Envío gratis desde $250.000.",
        "warranty": "Garantía oficial de fabricante + 30 días de cambio directo con KINETIC.",
    }


MCP_TOOLS_DEFINITIONS: list[dict[str, Any]] = [
    {
        "name": "search_products",
        "description": "Busca productos reales activos con stock en el catálogo de KINETIC por texto, categoría o rango de precios.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Palabras clave del producto (ej: 'rtx 5060', 'ryzen', 'teclado')"},
                "category": {"type": "string", "description": "Categoría exacta opcional (ej: 'Placas de Video', 'Notebooks', 'Procesadores', 'PCs Armadas')"},
                "max_price": {"type": "number", "description": "Precio máximo en ARS"},
                "min_price": {"type": "number", "description": "Precio mínimo en ARS"},
                "sort_by": {"type": "string", "enum": ["relevance", "price_asc", "price_desc"]},
                "limit": {"type": "integer", "default": 5},
            },
        },
    },
    {
        "name": "search_technical_manuals",
        "description": "Busca en los manuales técnicos (RAG) detalles de hardware: TDP, fuente recomendada, conectores PCIe, slots M.2, DDR4/DDR5, refrigeración y dimensiones.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Consulta técnica (ej: 'fuente recomendada RTX 5060', 'slots RAM Lenovo LOQ')"},
                "category": {"type": "string", "description": "Categoría opcional"},
                "top_k": {"type": "integer", "default": 3},
            },
            "required": ["query"],
        },
    },
    {
        "name": "create_quote",
        "description": "Genera una cotización formal con productos reales del catálogo, cálculo de envío, cupones de descuento, total por transferencia y cuotas.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "budget_ars": {"type": "number", "description": "Presupuesto máximo aproximado en pesos ARS"},
                "use_case": {"type": "string", "description": "Uso previsto: gaming, programar, notebook, perifericos, upgrade"},
                "product_ids": {"type": "array", "items": {"type": "integer"}, "description": "IDs específicos de productos a cotizar"},
                "coupon_code": {"type": "string", "description": "Cupón opcional: NAVIDAD10, KINETIC15, GIFT25000"},
                "installments": {"type": "integer", "default": 6, "description": "Cantidad de cuotas (1, 3, 6, 9, 12)"},
            },
        },
    },
    {
        "name": "check_pc_compatibility",
        "description": "Valida compatibilidad de socket (AM4/AM5/LGA1700), RAM (DDR4/DDR5) y potencia de fuente (Watts) entre componentes.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "cpu_name": {"type": "string"},
                "motherboard_name": {"type": "string"},
                "ram_name": {"type": "string"},
                "gpu_name": {"type": "string"},
                "psu_name": {"type": "string"},
            },
        },
    },
    {
        "name": "get_store_policies",
        "description": "Obtiene políticas de pagos, Mercado Pago, cuotas, cupones, envíos y garantía de KINETIC.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "topic": {"type": "string", "default": "all"},
            },
        },
    },
]


def get_openai_tools_schema() -> list[dict[str, Any]]:
    """Return tools formatted for OpenAI / Adaption Labs Chat Completions tool calling."""
    return [
        {
            "type": "function",
            "function": {
                "name": t["name"],
                "description": t["description"],
                "parameters": t["inputSchema"],
            },
        }
        for t in MCP_TOOLS_DEFINITIONS
    ]


def execute_tool(name: str, arguments: dict[str, Any], db: Session) -> dict[str, Any]:
    """Dispatch an MCP / AI tool call by name."""
    if name == "search_products":
        return tool_search_products(
            db=db,
            query=str(arguments.get("query", "")),
            category=arguments.get("category"),
            max_price=arguments.get("max_price"),
            min_price=arguments.get("min_price"),
            sort_by=str(arguments.get("sort_by", "relevance")),
            limit=int(arguments.get("limit", 5)),
        )
    if name == "search_technical_manuals":
        return tool_search_technical_manuals(
            query=str(arguments.get("query", "")),
            category=arguments.get("category"),
            top_k=int(arguments.get("top_k", 3)),
        )
    if name == "create_quote":
        return tool_create_quote(
            db=db,
            budget_ars=arguments.get("budget_ars"),
            use_case=str(arguments.get("use_case", "general")),
            product_ids=arguments.get("product_ids"),
            coupon_code=arguments.get("coupon_code"),
            installments=int(arguments.get("installments", 6)),
        )
    if name == "check_pc_compatibility":
        return tool_check_pc_compatibility(
            cpu_name=str(arguments.get("cpu_name", "")),
            motherboard_name=str(arguments.get("motherboard_name", "")),
            ram_name=str(arguments.get("ram_name", "")),
            gpu_name=str(arguments.get("gpu_name", "")),
            psu_name=str(arguments.get("psu_name", "")),
        )
    if name == "get_store_policies":
        return tool_get_store_policies(topic=str(arguments.get("topic", "all")))
    return {"error": f"Unknown tool: {name}"}
