"""Engine/session factory.

Resolution order for the database URL:
1. `DATABASE_URL` env var (loaded from .env by config.get_settings)
2. explicit override passed in (tests use sqlite in-memory)

PostgreSQL is the target. Until Docker/PostgreSQL is ready, set
DATABASE_URL=sqlite:///dev.db for local development — the documented
local equivalent (deviation D-02). Production must not run on SQLite.
"""

from __future__ import annotations

from contextlib import contextmanager

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from ..config import get_settings
from ..exceptions import ConfigError
from .models import Base


def make_engine(url: str | None = None) -> Engine:
    url = url or get_settings().database_url or "sqlite:///dev.db"
    if url.startswith("sqlite") and get_settings().app_env == "production":
        raise ConfigError("SQLite is not permitted in production — set a PostgreSQL DATABASE_URL.")
    connect = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(url, connect_args=connect, pool_pre_ping=True)


def init_db(engine: Engine) -> None:
    """Create all tables. For Alembic-managed Postgres this is a no-op
    once migrations have run; it is the bootstrap path for sqlite/dev."""
    Base.metadata.create_all(engine)


@contextmanager
def session_scope(engine: Engine):
    """Transactional scope: commit on success, rollback on error."""
    factory = sessionmaker(bind=engine, expire_on_commit=False)
    session: Session = factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
