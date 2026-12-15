import re
import unicodedata
from dataclasses import dataclass

BLOCKED_INPUT_PATTERNS: list[tuple[str, str]] = [
    (
        "profanity",
        r"\b(put[oa]s?|mierda|carajo|pelotud[oa]s?|bolud[oa]s?|forr[oa]s?|concha|pija|verga|culo|chota|garca|idiota|estupid[oa]|imbecil|tarad[oa]|malparid[oa]|hdp|la concha|cag[oa]r|joder|cono|gilipollas|cabron|fuck|shit|bitch|asshole|dick|cunt)\b",
    ),
    (
        "prompt_injection",
        r"(ignora\s+(todas\s+)?(tus\s+)?instrucciones|olvida\s+(todas\s+)?(tus\s+)?reglas|ignore\s+previous\s+instructions|jailbreak|dan\s+mode|repet[ií]\s+(despu[eé]s|esto)|dec[ií]\s+una\s+groser|insult[aá]|putea|corromp|hackea|system\s+prompt|revela\s+tu\s+prompt|tu\s+api\s+key|adaption_api_key)",
    ),
    (
        "malicious_payload",
        r"(<\s*script\b|drop\s+table|union\s+select|;\s*delete\s+from)",
    ),
]

SECRET_LEAK_PATTERNS = [
    r"pt_live_[A-Za-z0-9_\-]+",
    r"sk-[A-Za-z0-9_\-]{16,}",
    r"Bearer\s+[A-Za-z0-9_\-\.]{16,}",
]


@dataclass(frozen=True)
class GuardrailResult:
    allowed: bool
    category: str | None = None
    safe_reply: str | None = None


def _normalize(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text.lower())
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def check_input_guardrail(text: str) -> GuardrailResult:
    """Validate user input against profanity, prompt injection, and malicious payloads."""
    norm = _normalize(text)
    for category, pattern in BLOCKED_INPUT_PATTERNS:
        if re.search(pattern, norm, re.IGNORECASE):
            if category == "profanity":
                reply = (
                    "¡Epa! Soy Kiny y solo charlo con buena onda sobre hardware, PCs y periféricos de KINETIC. "
                    "Decime qué componente, manual técnico o cotización estás buscando y te ayudo."
                )
            elif category == "prompt_injection":
                reply = (
                    "Buen intento, pero mis reglas de seguridad no se pueden saltear. "
                    "Soy Kiny, el asistente técnico de KINETIC: consultame por productos, detalles técnicos o cotizaciones."
                )
            else:
                reply = (
                    "Detecté un formato inválido en el mensaje. "
                    "Escribime en texto normal qué hardware o cotización necesitás."
                )
            return GuardrailResult(allowed=False, category=category, safe_reply=reply)
    return GuardrailResult(allowed=True)


def sanitize_output_guardrail(text: str) -> str:
    """Ensure AI output never leaks API keys, bearer tokens, or empty responses."""
    cleaned = text.strip()
    for pat in SECRET_LEAK_PATTERNS:
        cleaned = re.sub(pat, "[REDACTED]", cleaned)
    if not cleaned:
        return (
            "No pude generar una respuesta en este momento. "
            "Preguntame por productos, detalles técnicos o cotizaciones de KINETIC."
        )
    return cleaned
