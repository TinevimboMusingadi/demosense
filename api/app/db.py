import os
import re
from collections.abc import AsyncIterator
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.pool import NullPool

from app.config import settings

# libpq-style options that asyncpg does not understand in the URL.
_LIBPQ_ONLY = {"sslmode", "channel_binding", "sslrootcert", "options"}


def normalize_url(url: str) -> tuple[str, dict]:
    """Return an asyncpg SQLAlchemy URL plus connect_args.

    Hosts like Render and Neon hand out ``postgres://…?sslmode=require`` URLs; asyncpg needs the
    ``postgresql+asyncpg`` driver name and takes SSL as a connect argument instead.
    """
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://") :]
    parts = urlsplit(url)
    query = dict(parse_qsl(parts.query))
    connect_args: dict = {}
    sslmode = query.get("sslmode")
    if sslmode and sslmode not in ("disable", "allow", "prefer"):
        connect_args["ssl"] = "require"
    if "-pooler" in (parts.hostname or ""):
        # PgBouncer in transaction mode cannot keep prepared statements between transactions.
        connect_args["statement_cache_size"] = 0
    query = {k: v for k, v in query.items() if k not in _LIBPQ_ONLY}
    return urlunsplit(parts._replace(query=urlencode(query))), connect_args


DATABASE_URL, CONNECT_ARGS = normalize_url(settings.database_url)

DB_SCHEMA = settings.db_schema.strip()
if DB_SCHEMA:
    if not re.fullmatch(r"[a-z_][a-z0-9_]{0,62}", DB_SCHEMA):
        raise ValueError("DB_SCHEMA must be a lowercase Postgres identifier")
    # Every connection resolves unqualified table names in this schema only.
    CONNECT_ARGS["server_settings"] = {"search_path": DB_SCHEMA}

# Serverless (Vercel) functions are frozen between requests, so pooled connections go stale; open one per
# request there and let the database-side pooler (e.g. Neon's) do the pooling. Long-running servers pool.
SERVERLESS = bool(os.environ.get("VERCEL"))
_engine_kwargs = {"poolclass": NullPool} if SERVERLESS else {"pool_size": 10, "max_overflow": 20, "pool_pre_ping": True}
engine = create_async_engine(DATABASE_URL, connect_args=CONNECT_ARGS, **_engine_kwargs)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
