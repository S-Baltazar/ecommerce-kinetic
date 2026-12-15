from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.dependencies import get_db
from app.services.pc_benchmark_service import (
    analyze_build_against_game,
    get_popular_games,
    search_games,
)

router = APIRouter(prefix="/pc-test", tags=["PC Benchmark"])


class PcBuildInput(BaseModel):
    cpu_id: int | None = None
    motherboard_id: int | None = None
    ram_id: int | None = None
    gpu_id: int | None = None
    storage_ids: list[int] = Field(default_factory=list)
    psu_id: int | None = None
    cpu_name: str | None = None
    motherboard_name: str | None = None
    ram_name: str | None = None
    gpu_name: str | None = None
    storage_names: list[str] = Field(default_factory=list)
    psu_name: str | None = None


class PcAnalyzeRequest(BaseModel):
    game_query: str | None = Field(default=None, max_length=120)
    steam_app_id: int | None = Field(default=None, ge=1)
    build: PcBuildInput


@router.get("/games/popular")
def list_popular_games() -> list[dict]:
    """Return popular benchmark titles with Steam/Metacritic metadata."""
    return get_popular_games()


@router.get("/games/search")
def search_steam_games(
    q: str = Query(..., min_length=1, max_length=100, description="Game title to search"),
) -> list[dict]:
    """Search games via Steam Store API and curated catalog."""
    return search_games(q)


@router.post("/analyze")
def analyze_pc_build(
    payload: PcAnalyzeRequest,
    db: Session = Depends(get_db),
) -> dict:
    """Analyze a custom PC build against a game's minimum & recommended requirements."""
    if not payload.steam_app_id and not (payload.game_query and payload.game_query.strip()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Debes indicar un juego (game_query o steam_app_id).",
        )

    return analyze_build_against_game(
        db=db,
        build_payload=payload.build.model_dump(),
        game_query=payload.game_query,
        steam_app_id=payload.steam_app_id,
    )
