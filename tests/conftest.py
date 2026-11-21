"""Hermetic pytest session isolation for VECTRA database and runtime state (`tests/conftest.py`)."""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

import pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "api", ROOT_DIR / "apps" / "workers"):
    path_str = str(extra_path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

# Isolate database & state store BEFORE test modules import session/app
_TEST_TMP_DIR = Path(tempfile.mkdtemp(prefix="vectra_pytest_"))
os.environ["VECTRA_DATABASE_URL"] = f"sqlite+aiosqlite:///{(_TEST_TMP_DIR / 'test_vectra.db').as_posix()}"
os.environ["VECTRA_STATE_FILE"] = str(_TEST_TMP_DIR / ".vectra_test_state.json")
os.environ.setdefault("VECTRA_AUTH_MODE", "dev")

from state_store import VectraStateStore, reset_state_store  # noqa: E402
from vectra_db.session import reset_engine  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _hermetic_vectra_runtime():
    """Ensure every pytest run uses an isolated temp SQLite DB and JSON state file."""
    reset_engine()
    reset_state_store(VectraStateStore(redis_url="", state_file=os.environ["VECTRA_STATE_FILE"]))
    yield
    reset_engine()
