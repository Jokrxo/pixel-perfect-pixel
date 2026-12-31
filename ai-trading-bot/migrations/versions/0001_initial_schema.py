"""initial schema — all 17 spec tables (v2.2 §13)

Revision ID: 0001
Revises:
Create Date: 2026-12-31

Baseline migration: creates the schema exactly as declared in
trading_team.db.models (single source of truth). Subsequent migrations
will be incremental op-based diffs.
"""

from __future__ import annotations

import sys
from pathlib import Path

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "src"))
from trading_team.db.models import Base  # noqa: E402


def upgrade() -> None:
    Base.metadata.create_all(op.get_bind())


def downgrade() -> None:
    Base.metadata.drop_all(op.get_bind())
