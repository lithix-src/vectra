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


def _split_sql_statements(sql_text: str) -> list[str]:
    """Split PostgreSQL DDL into single statements for asyncpg prepared execution."""
    statements: list[str] = []
    buf: list[str] = []
    in_single = False
    in_dollar = False
    i, n = 0, len(sql_text)
    while i < n:
        ch = sql_text[i]
        if not in_single and not in_dollar and ch == "-" and i + 1 < n and sql_text[i + 1] == "-":
            end_line = sql_text.find("\n", i)
            i = n if end_line == -1 else end_line + 1
            continue
        if not in_single and sql_text[i : i + 2] == "$$":
            in_dollar = not in_dollar
            buf.append("$$")
            i += 2
            continue
        if not in_dollar and ch == "'":
            in_single = not in_single
            buf.append(ch)
            i += 1
            continue
        if ch == ";" and not in_single and not in_dollar:
            stmt = "".join(buf).strip()
            if stmt:
                statements.append(stmt)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    tail = "".join(buf).strip()
    if tail:
        statements.append(tail)
    return statements


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        sql_path = Path(__file__).resolve().parents[2] / "sql" / "init_extensions_and_rls.sql"
        for statement in _split_sql_statements(sql_path.read_text(encoding="utf-8")):
            op.execute(statement)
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
