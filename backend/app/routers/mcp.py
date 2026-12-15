from typing import Any

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.services.mcp_service import MCP_TOOLS_DEFINITIONS, execute_tool
from app.services.rag_service import get_rag_service

router = APIRouter(prefix="/mcp", tags=["MCP Server"])


class JsonRpcRequest(BaseModel):
    jsonrpc: str = "2.0"
    id: str | int | None = None
    method: str
    params: dict[str, Any] = Field(default_factory=dict)


@router.get("/tools")
def list_mcp_tools() -> dict[str, Any]:
    """Discovery endpoint listing all MCP tools and RAG resources."""
    rag = get_rag_service()
    return {
        "server": "kinetic-ecommerce-mcp",
        "version": "1.0.0",
        "protocolVersion": "2024-11-05",
        "tools": MCP_TOOLS_DEFINITIONS,
        "resources": rag.list_manuals(),
    }


@router.post("")
def mcp_jsonrpc_endpoint(
    payload: JsonRpcRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Streamable HTTP JSON-RPC 2.0 MCP Server endpoint."""
    method = payload.method
    params = payload.params or {}
    rag = get_rag_service()

    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": payload.id,
            "result": {
                "protocolVersion": "2024-11-05",
                "serverInfo": {"name": "kinetic-ecommerce-mcp", "version": "1.0.0"},
                "capabilities": {"tools": {}, "resources": {}},
            },
        }

    if method == "tools/list":
        return {
            "jsonrpc": "2.0",
            "id": payload.id,
            "result": {"tools": MCP_TOOLS_DEFINITIONS},
        }

    if method == "tools/call":
        tool_name = str(params.get("name", ""))
        arguments = params.get("arguments") or {}
        if not isinstance(arguments, dict):
            return {
                "jsonrpc": "2.0",
                "id": payload.id,
                "error": {"code": -32602, "message": "arguments must be an object"},
            }
        import json

        result = execute_tool(tool_name, arguments, db)
        is_error = "error" in result
        return {
            "jsonrpc": "2.0",
            "id": payload.id,
            "result": {
                "content": [{"type": "text", "text": json.dumps(result, ensure_ascii=False)}],
                "structuredContent": result,
                "isError": is_error,
            },
        }

    if method == "resources/list":
        return {
            "jsonrpc": "2.0",
            "id": payload.id,
            "result": {"resources": rag.list_manuals()},
        }

    if method == "resources/read":
        uri = str(params.get("uri", ""))
        manual_id = uri.replace("manual://", "", 1)
        text = rag.get_manual_text(manual_id)
        if text is None:
            return {
                "jsonrpc": "2.0",
                "id": payload.id,
                "error": {"code": -32002, "message": f"Resource not found: {uri}"},
            }
        return {
            "jsonrpc": "2.0",
            "id": payload.id,
            "result": {
                "contents": [{"uri": uri, "mimeType": "text/markdown", "text": text}],
            },
        }

    return {
        "jsonrpc": "2.0",
        "id": payload.id,
        "error": {"code": -32601, "message": f"Method not found: {method}"},
    }
