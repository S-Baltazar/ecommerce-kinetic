from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import settings
from app.dependencies import get_db
from app.services.ai_orchestrator import process_chat_message

router = APIRouter(prefix="/chat", tags=["Assistant"])


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)


class ChatProductRef(BaseModel):
    id: int
    name: str
    price: str
    category: str


class ChatSourceRef(BaseModel):
    manual_id: str
    title: str
    category: str
    section: str
    source: str
    score: float


class ChatResponse(BaseModel):
    reply: str
    products: list[ChatProductRef] = []
    quote: dict[str, Any] | None = None
    sources: list[ChatSourceRef] = []
    agent_trace: dict[str, Any] | None = None


@router.get("/ai-status")
def get_ai_status() -> dict[str, Any]:
    """Return current AI architecture status, Adaption Labs configuration, and active capabilities."""
    return {
        "adaption_configured": bool(settings.ADAPTION_API_KEY),
        "adaption_base_url": settings.ADAPTION_BASE_URL,
        "frontdesk_model": settings.ADAPTION_FRONTDESK_MODEL,
        "planner_model": settings.ADAPTION_PLANNER_MODEL,
        "capabilities": ["guardrail", "frontdesk_router", "planner_tool_calling", "rag_manuals", "mcp_server", "quote_builder"],
    }


@router.post("", response_model=ChatResponse)
def ask_assistant(payload: ChatRequest, db: Session = Depends(get_db)) -> ChatResponse:
    """Kiny AI assistant: Guardrail -> Frontdesk -> Backend Planner (Tool Calling + RAG + MCP)."""
    result = process_chat_message(payload.message, db)
    refs = [
        ChatProductRef(
            id=p["id"],
            name=p["name"],
            price=p.get("price_formatted", p.get("price", "")),
            category=p["category"],
        )
        for p in result.get("products", [])
    ]
    sources = [
        ChatSourceRef(
            manual_id=s["manual_id"],
            title=s["title"],
            category=s["category"],
            section=s["section"],
            source=s["source"],
            score=float(s.get("score", 0.0)),
        )
        for s in result.get("sources", [])
    ]
    return ChatResponse(
        reply=result["reply"],
        products=refs,
        quote=result.get("quote"),
        sources=sources,
        agent_trace=result.get("agent_trace"),
    )
