"""Initial VECTRA schema with pgvector, Apache AGE, and Row-Level Security.

Revision ID: 0001_initial_vectra_schema
Revises: None
Create Date: 2026-11-14
"""
from __future__ import annotations

from pathlib import Path
from alembic import op

from vectra_db.models import Base

revision = "0001_initial_vectra_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        sql_path = Path(__file__).resolve().parents[2] / "sql" / "init_extensions_and_rls.sql"
        op.execute(sql_path.read_text(encoding="utf-8"))
    else:
        Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP TABLE IF EXISTS consultant_notes CASCADE;")
        op.execute("DROP TABLE IF EXISTS associative_edges CASCADE;")
        op.execute("DROP TABLE IF EXISTS node_sources CASCADE;")
        op.execute("DROP TABLE IF EXISTS canonical_nodes CASCADE;")
        op.execute("DROP TABLE IF EXISTS user_integrations CASCADE;")
    else:
        Base.metadata.drop_all(bind=bind)
