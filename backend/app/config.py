from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    DATABASE_URL: str = "postgresql://admin:password123@localhost:5432/ecommerce"
    SECRET_KEY: str = "dev-secret-key-change-in-production-8c4f2a9b1e7d6c3a"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    GOOGLE_CLIENT_ID: str = ""
    MERCADOPAGO_ACCESS_TOKEN: str = ""
    FRONTEND_URL: str = "http://localhost:5173"

    # Adaption Labs AI (https://adaptionlabs.ai/)
    ADAPTION_API_KEY: str = ""
    ADAPTION_BASE_URL: str = "https://api.prod.adaptionlabs.ai/api/v1"
    ADAPTION_FRONTDESK_MODEL: str = "glm-5.3-flash"
    ADAPTION_PLANNER_MODEL: str = "qwen3.5-397b"
    ADAPTION_TIMEOUT_SECONDS: float = 25.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
