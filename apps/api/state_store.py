"""Persistent Runtime State Store (Redis + Compact JSON Fallback) (`apps/api/state_store.py`).

Provides `VectraStateStore` for persisting ephemeral runtime state across restarts:
- X OAuth 2.0 PKCE state entries (`pkce_states`)
- Boardroom Presentation sessions (`presentation_sessions`)
- Zero-Trust MCP Gateway immutable audit log (`mcp_audit_log`)
- Temporal/Worker collector schedule overrides (`collector_schedules`)

Uses Redis (`REDIS_URL`) when the `redis` library is installed and Redis is reachable,
otherwise transparently persists compact single-line JSON to `packages/db/.vectra_runtime_state.json`
with an in-memory cache and safe atomic writes.
"""
from __future__ import annotations

import json
import os
import threading
from pathlib import Path
from typing import Any, Dict, List

ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_STATE_FILE = ROOT_DIR / "packages" / "db" / ".vectra_runtime_state.json"


class VectraStateStore:
    """Hybrid Redis / local JSON state store with in-memory cache and safe fallback."""

    def __init__(
        self,
        *,
        redis_url: str | None = None,
        state_file: Path | str | None = None,
        key_prefix: str = "vectra:state:",
    ) -> None:
        self._lock = threading.RLock()
        self._key_prefix = key_prefix
        env_file = os.getenv("VECTRA_STATE_FILE", "").strip()
        self._state_file = Path(state_file) if state_file else (Path(env_file) if env_file else DEFAULT_STATE_FILE)
        self._redis_url = redis_url if redis_url is not None else os.getenv("REDIS_URL", "").strip()
        self._redis = self._connect_redis(self._redis_url)
        self._cache: Dict[str, Any] = {}
        if self._redis is None:
            self._load_disk_unlocked()

    @staticmethod
    def _connect_redis(redis_url: str) -> Any | None:
        if not redis_url:
            return None
        try:
            import redis as redis_lib  # type: ignore[import-not-found]

            client = redis_lib.Redis.from_url(
                redis_url,
                decode_responses=True,
                socket_connect_timeout=0.5,
                socket_timeout=0.5,
            )
            client.ping()
            return client
        except Exception:
            return None

    @property
    def backend(self) -> str:
        return "redis" if self._redis is not None else "json_file"

    @property
    def state_file(self) -> Path:
        return self._state_file

    def _redis_key(self, namespace: str) -> str:
        return f"{self._key_prefix}{namespace}"

    def _load_disk_unlocked(self) -> None:
        try:
            if self._state_file.exists():
                raw = self._state_file.read_text(encoding="utf-8").strip()
                if raw:
                    parsed = json.loads(raw)
                    if isinstance(parsed, dict):
                        self._cache = parsed
        except Exception:
            pass

    def _flush_disk_unlocked(self) -> None:
        try:
            self._state_file.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = self._state_file.with_suffix(".json.tmp")
            # Compact single-line JSON keeps disk state small and Gate-2 LOC safe.
            payload = json.dumps(self._cache, separators=(",", ":"), default=str)
            tmp_path.write_text(payload, encoding="utf-8")
            os.replace(tmp_path, self._state_file)
        except Exception:
            pass

    def _read_namespace_unlocked(self, namespace: str, default: Any) -> Any:
        if self._redis is not None:
            try:
                raw = self._redis.get(self._redis_key(namespace))
                if raw is not None:
                    parsed = json.loads(raw)
                    self._cache[namespace] = parsed
                    return parsed
            except Exception:
                self._redis = None
                self._load_disk_unlocked()
        if namespace in self._cache:
            return self._cache[namespace]
        return default

    def _write_namespace_unlocked(self, namespace: str, value: Any) -> None:
        self._cache[namespace] = value
        if self._redis is not None:
            try:
                self._redis.set(self._redis_key(namespace), json.dumps(value, separators=(",", ":"), default=str))
                return
            except Exception:
                self._redis = None
        self._flush_disk_unlocked()

    def get_namespace(self, namespace: str) -> Dict[str, Any]:
        with self._lock:
            val = self._read_namespace_unlocked(namespace, {})
            return dict(val) if isinstance(val, dict) else {}

    def set_namespace(self, namespace: str, data: Any) -> None:
        with self._lock:
            self._write_namespace_unlocked(namespace, data)

    def get_item(self, namespace: str, key: str, default: Any = None) -> Any:
        with self._lock:
            bucket = self.get_namespace(namespace)
            return bucket.get(key, default)

    def set_item(
        self,
        namespace: str,
        key: str,
        value: Any,
        *,
        max_items: int | None = None,
    ) -> None:
        with self._lock:
            bucket = self.get_namespace(namespace)
            bucket[key] = value
            if max_items is not None and len(bucket) > max_items:
                excess = len(bucket) - max_items
                for old_key in list(bucket.keys())[:excess]:
                    bucket.pop(old_key, None)
            self._write_namespace_unlocked(namespace, bucket)

    def pop_item(self, namespace: str, key: str, default: Any = None) -> Any:
        with self._lock:
            bucket = self.get_namespace(namespace)
            if key not in bucket:
                return default
            val = bucket.pop(key)
            self._write_namespace_unlocked(namespace, bucket)
            return val

    def delete_item(self, namespace: str, key: str) -> None:
        self.pop_item(namespace, key, None)

    def get_list(self, namespace: str) -> List[Any]:
        with self._lock:
            val = self._read_namespace_unlocked(namespace, [])
            return list(val) if isinstance(val, list) else []

    def prepend_list(self, namespace: str, item: Any, *, max_items: int = 100) -> List[Any]:
        with self._lock:
            items = self.get_list(namespace)
            items.insert(0, item)
            if len(items) > max_items:
                items = items[:max_items]
            self._write_namespace_unlocked(namespace, items)
            return list(items)


_DEFAULT_STORE: VectraStateStore | None = None
_STORE_LOCK = threading.Lock()


def get_state_store() -> VectraStateStore:
    """Return the process-wide `VectraStateStore` singleton."""
    global _DEFAULT_STORE
    with _STORE_LOCK:
        if _DEFAULT_STORE is None:
            _DEFAULT_STORE = VectraStateStore()
        return _DEFAULT_STORE


def reset_state_store(store: VectraStateStore | None = None) -> VectraStateStore:
    """Replace or reinitialize the process-wide `VectraStateStore` (useful for tests)."""
    global _DEFAULT_STORE
    with _STORE_LOCK:
        _DEFAULT_STORE = store if store is not None else VectraStateStore()
        return _DEFAULT_STORE


__all__ = [
    "DEFAULT_STATE_FILE",
    "VectraStateStore",
    "get_state_store",
    "reset_state_store",
]
