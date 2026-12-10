from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: str = "development"
    database_url: str = "postgresql+asyncpg://demosense:demosense@localhost:5432/demosense"
    # Optional Postgres schema for all DemoSense tables, so the app can share a database with other apps.
    db_schema: str = ""
    # Empty = no Redis: rate limiting is off and AI briefs run in-process (fine for demos and serverless).
    redis_url: str = ""
    # Send AI briefs to the arq background worker. Needs REDIS_URL and a running worker; when off,
    # briefs are written during the request and Redis (if set) is used only for rate limiting.
    background_worker: bool = False
    # Run migrations (and seed demo data into an empty database) when the app starts. Used on Vercel.
    auto_migrate: bool = False
    seed_demo_data: bool = False

    jwt_secret: str = "dev-only-change-me-dev-only-change-me"
    access_token_minutes: int = 15
    refresh_token_days: int = 30
    cookie_secure: bool = False
    cookie_domain: str | None = None

    # Comma-separated list of origins allowed to call the API directly (the web app normally proxies).
    cors_origins: str = "http://localhost:3000"

    anthropic_api_key: str | None = None
    ai_model: str = "claude-opus-5-5"

    # S3-compatible storage (Cloudflare R2) for uploads
    s3_endpoint_url: str | None = None
    s3_bucket: str | None = None
    s3_access_key_id: str | None = None
    s3_secret_access_key: str | None = None
    s3_public_base_url: str | None = None

    rate_limit_enabled: bool = True
    rate_limit_per_minute: int = 300
    rate_limit_auth_per_minute: int = 10
    rate_limit_write_per_minute: int = 60

    @property
    def is_production(self) -> bool:
        return self.env == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
