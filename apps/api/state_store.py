"""Persistent Runtime State Store (Redis + Cross-Process Safe JSON Fallback) (`apps/api/state_store.py`).

Provides `VectraStateStore` for persisting ephemeral runtime state across restarts:
- X OAuth 2.0 PKCE state entries (`pkce_states`)
- Tenant-owned Boardroom Presentation sessions (`presentation_sessions`)
- Zero-Trust MCP Gateway audit log (`mcp_audit_log`)
- Temporal/Worker collector schedule overrides (`collector_schedules`)
- Per-tenant Agent Brief history, Saved Reports & global node weight overrides

Uses Redis (`REDIS_URL`) with optimistic `WATCH` retry when reachable, otherwise
persists compact single-line JSON with cross-process file locking (`fcntl.flock` on POSIX),
reload-before-write merge safety, and unique per-write atomic temp files.
"""
from __future__ import annotations

import json
import os
import threading
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Callable, Dict, Iterator, List

try:
    import fcntl  # type: ignore[import-not-found]
except ImportError:  # pragma: no cover - Windows fallback
    fcntl = None

ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_STATE_FILE = ROOT_DIR / "packages" / "db" / ".vectra_runtime_state.json"


class VectraStateStore:
    """Hybrid Redis / cross-process safe local JSON state store."""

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
        self._disk_sig: tuple[int, int] | None = None
        if self._redis is None:
            self._load_disk_unlocked(force=True)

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

    @contextmanager
    def _file_lock(self) -> Iterator[None]:
        self._state_file.parent.mkdir(parents=True, exist_ok=True)
        if fcntl is None:
            yield
            return
        lock_path = self._state_file.with_name(f".{self._state_file.name}.lock")
        with open(lock_path, "a+", encoding="utf-8") as lock_fh:
            fcntl.flock(lock_fh.fileno(), fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(lock_fh.fileno(), fcntl.LOCK_UN)

    def _load_disk_unlocked(self, *, force: bool = False) -> None:
        try:
            if not self._state_file.exists():
                return
            st = self._state_file.stat()
            sig = (st.st_mtime_ns, st.st_size)
            if not force and sig == self._disk_sig:
                return
            raw = self._state_file.read_text(encoding="utf-8").strip()
            if raw:
                parsed = json.loads(raw)
                if isinstance(parsed, dict):
                    self._cache = parsed
                    self._disk_sig = sig
        except Exception:
            pass

    def _flush_disk_unlocked(self) -> None:
        self._state_file.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = self._state_file.with_name(
            f".{self._state_file.name}.{os.getpid()}.{uuid.uuid4().hex[:8]}.tmp"
        )
        payload = json.dumps(self._cache, separators=(",", ":"), default=str)
        try:
            tmp_path.write_text(payload, encoding="utf-8")
            os.replace(tmp_path, self._state_file)
            st = self._state_file.stat()
            self._disk_sig = (st.st_mtime_ns, st.st_size)
        except Exception:
            tmp_path.unlink(missing_ok=True)

    def _read_namespace_unlocked(self, namespace: str, default: Any) -> Any:
        if self._redis is not None:
            try:
                raw = self._redis.get(self._redis_key(namespace))
                if raw is not None:
                    parsed = json.loads(raw)
                    self._cache[namespace] = parsed
                    return parsed
                return default
            except Exception:
                self._redis = None
        self._load_disk_unlocked()
        return self._cache.get(namespace, default)

    def _mutate_namespace(
        self,
        namespace: str,
        default_factory: Callable[[], Any],
        mutator: Callable[[Any], tuple[Any, Any]],
    ) -> Any:
        with self._lock:
            if self._redis is not None:
                key = self._redis_key(namespace)
                try:
                    for _ in range(5):
                        with self._redis.pipeline() as pipe:
                            try:
                                pipe.watch(key)
                                raw = pipe.get(key)
                                current = json.loads(raw) if raw is not None else default_factory()
                                updated, result = mutator(current)
                                pipe.multi()
                                pipe.set(key, json.dumps(updated, separators=(",", ":"), default=str))
                                pipe.execute()
                                self._cache[namespace] = updated
                                return result
                            except Exception as exc:
                                if exc.__class__.__name__ == "WatchError":
                                    continue
                                raise
                except Exception:
                    self._redis = None

            with self._file_lock():
                self._load_disk_unlocked(force=True)
                current = self._cache.get(namespace)
                if current is None:
                    current = default_factory()
                updated, result = mutator(current)
                self._cache[namespace] = updated
                self._flush_disk_unlocked()
                return result

    def get_namespace(self, namespace: str) -> Dict[str, Any]:
        with self._lock:
            val = self._read_namespace_unlocked(namespace, {})
            return dict(val) if isinstance(val, dict) else {}

    def set_namespace(self, namespace: str, data: Any) -> None:
        self._mutate_namespace(namespace, dict, lambda _cur: (data, None))

    def get_item(self, namespace: str, key: str, default: Any = None) -> Any:
        with self._lock:
            return self.get_namespace(namespace).get(key, default)

    def set_item(
        self,
        namespace: str,
        key: str,
        value: Any,
        *,
        max_items: int | None = None,
    ) -> None:
        def _apply(cur: Any) -> tuple[Dict[str, Any], None]:
            bucket = dict(cur) if isinstance(cur, dict) else {}
            bucket[key] = value
            if max_items is not None and len(bucket) > max_items:
                for old_key in list(bucket.keys())[: len(bucket) - max_items]:
                    bucket.pop(old_key, None)
            return bucket, None

        self._mutate_namespace(namespace, dict, _apply)

    def pop_item(self, namespace: str, key: str, default: Any = None) -> Any:
        def _apply(cur: Any) -> tuple[Dict[str, Any], Any]:
            bucket = dict(cur) if isinstance(cur, dict) else {}
            val = bucket.pop(key, default)
            return bucket, val

        return self._mutate_namespace(namespace, dict, _apply)

    def delete_item(self, namespace: str, key: str) -> None:
        self.pop_item(namespace, key, None)

    def get_list(self, namespace: str) -> List[Any]:
        with self._lock:
            val = self._read_namespace_unlocked(namespace, [])
            return list(val) if isinstance(val, list) else []

    def prepend_list(self, namespace: str, item: Any, *, max_items: int = 100) -> List[Any]:
        def _apply(cur: Any) -> tuple[List[Any], List[Any]]:
            items = list(cur) if isinstance(cur, list) else []
            items.insert(0, item)
            if len(items) > max_items:
                items = items[:max_items]
            return items, list(items)

        return self._mutate_namespace(namespace, list, _apply)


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
