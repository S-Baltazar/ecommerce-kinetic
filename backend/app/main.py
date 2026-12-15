from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import admin, auth, cart, chat, mcp, orders, payments, pc_test, products

app = FastAPI(
    title="TechGear E-Commerce API",
    version="1.0.0",
    description="Full Stack E-Commerce REST API built with FastAPI & PostgreSQL",
)

allowed_origins = list(
    {
        "http://localhost:5173",
        settings.FRONTEND_URL.rstrip("/"),
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(payments.router)
app.include_router(chat.router)
app.include_router(mcp.router)
app.include_router(admin.router)
app.include_router(pc_test.router)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Simple health check endpoint."""
    return {"status": "ok"}
