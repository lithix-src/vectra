"""Cross-Platform Environment Discovery, Dev Orchestration & Container Runtime Helpers (`scripts/vectra_runtime.py`).

Extracted from `scripts/vectra_cli.py` to enforce the <= 350 LOC modularity budget while preserving
100% compatibility for Windows, WSL, macOS, and Linux workflows (`uv` + `pnpm` + `nerdctl`/`docker`).
"""
from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
from pathlib import Path
from typing import Callable

SCRIPT_DIR = Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent
VENV_DIR = ROOT_DIR / ".venv"


def _venv_python() -> str:
    """Return the workspace .venv Python executable if provisioned, else current interpreter."""
    if os.name == "nt":
        win_py = VENV_DIR / "Scripts" / "python.exe"
        if win_py.exists():
            return str(win_py)
    unix_py = VENV_DIR / "bin" / "python"
    if unix_py.exists():
        return str(unix_py)
    return sys.executable


def _venv_ready() -> bool:
    """Verify the workspace .venv exists and has core VECTRA backend packages importable."""
    py = _venv_python()
    if py == sys.executable and not VENV_DIR.exists():
        return False
    probe = subprocess.run(
        [py, "-c", "import pptx, fastapi, sqlalchemy, vectra_db"],
        cwd=str(ROOT_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return probe.returncode == 0


def _pnpm_cmd() -> list[str]:
    """Return a working pnpm command list, bypassing broken Corepack shims across Windows & WSL/POSIX."""
    candidates: list[list[str]] = []
    if os.name == "nt":
        user_profile = Path(os.environ.get("USERPROFILE", str(Path.home())))
        for exe_path in (
            user_profile / "scoop" / "apps" / "pnpm" / "current" / "pnpm.exe",
            user_profile / "scoop" / "shims" / "pnpm.exe",
        ):
            if exe_path.exists():
                candidates.append([str(exe_path)])
        for name in ("pnpm.exe", "pnpm.cmd", "pnpm"):
            found = shutil.which(name)
            if found:
                candidates.append([found])
        npx_bin = shutil.which("npx.cmd") or shutil.which("npx")
        if npx_bin:
            candidates.append([npx_bin, "--yes", "pnpm@10"])
    else:
        pnpm_home_bin = Path(os.environ.get("PNPM_HOME", str(Path.home() / ".local" / "share" / "pnpm"))) / "pnpm"
        if pnpm_home_bin.exists():
            candidates.append([str(pnpm_home_bin)])
        found = shutil.which("pnpm")
        if found:
            candidates.append([found])
        npx_bin = shutil.which("npx")
        if npx_bin:
            candidates.append([npx_bin, "--yes", "pnpm@10"])

    env = os.environ.copy()
    env["COREPACK_ENABLE_PROJECT_SPEC"] = "0"
    env["COREPACK_ENABLE_STRICT"] = "0"

    for cmd in candidates:
        try:
            probe = subprocess.run(
                [*cmd, "--version"],
                cwd=str(ROOT_DIR),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=15,
            )
            if probe.returncode == 0:
                return cmd
        except Exception:
            continue
    return ["pnpm"]


def _compose_cmd() -> list[str]:
    """Auto-detect Rancher Desktop's nerdctl compose or dockerd (moby) compose."""
    if shutil.which("nerdctl"):
        return ["nerdctl", "compose"]
    return ["docker", "compose"]


def _run(cmd: list[str], cwd: Path = ROOT_DIR) -> int:
    """Execute a subprocess command with Corepack strict mode disabled and print command trace."""
    print(f"[vectra-cli] $ {' '.join(cmd)} (cwd={cwd})")
    env = os.environ.copy()
    env["COREPACK_ENABLE_PROJECT_SPEC"] = "0"
    env["COREPACK_ENABLE_STRICT"] = "0"
    return subprocess.run(cmd, cwd=str(cwd), env=env).returncode


def _find_free_port(preferred: int) -> int:
    """Find the first available local TCP port starting at `preferred` (IPv4 + IPv6 check)."""
    for candidate in range(preferred, preferred + 20):
        in_use = False
        for family, addr in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
            try:
                with socket.socket(family, socket.SOCK_STREAM) as sock:
                    sock.settimeout(0.2)
                    if sock.connect_ex((addr, candidate)) == 0:
                        in_use = True
                        break
            except OSError:
                continue
        if not in_use:
            return candidate
    return preferred


def cmd_api(ensure_venv: Callable[[], int] | None = None) -> int:
    """Run the VECTRA FastAPI server locally on port 8000 with hot reload."""
    if ensure_venv is not None:
        rc = ensure_venv()
        if rc != 0:
            return rc
    return _run(
        [_venv_python(), "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"],
        cwd=ROOT_DIR / "apps" / "api",
    )


def cmd_worker(ensure_venv: Callable[[], int] | None = None) -> int:
    """Run the VECTRA Temporal.io intelligence worker locally."""
    if ensure_venv is not None:
        rc = ensure_venv()
        if rc != 0:
            return rc
    return _run([_venv_python(), "worker.py"], cwd=ROOT_DIR / "apps" / "workers")


def cmd_dev(ensure_venv: Callable[[], int] | None = None) -> int:
    """Ensure local environment is configured and launch FastAPI + Next.js 15 concurrently."""
    env_file = ROOT_DIR / ".env"
    env_example = ROOT_DIR / ".env.example"
    if not env_file.exists() and env_example.exists():
        shutil.copyfile(env_example, env_file)
        print("[vectra-cli] Created .env from .env.example")

    if ensure_venv is not None:
        rc = ensure_venv()
        if rc != 0:
            return rc

    pnpm_cmd = _pnpm_cmd()
    if not (ROOT_DIR / "node_modules").exists():
        rc = _run([*pnpm_cmd, "install", "--ignore-scripts"], cwd=ROOT_DIR)
        if rc != 0:
            return rc

    api_port = _find_free_port(int(os.environ.get("VECTRA_API_PORT", "8000")))
    web_port = _find_free_port(int(os.environ.get("VECTRA_WEB_PORT", "3000")))

    env = os.environ.copy()
    env["COREPACK_ENABLE_PROJECT_SPEC"] = "0"
    env["COREPACK_ENABLE_STRICT"] = "0"
    env["NEXT_PUBLIC_API_URL"] = f"http://127.0.0.1:{api_port}"
    print(f"[vectra-cli] Starting FastAPI (:{api_port}) and Next.js 15 Advisory OS (:{web_port})...")
    api_proc = subprocess.Popen(
        [_venv_python(), "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", str(api_port), "--reload"],
        cwd=str(ROOT_DIR / "apps" / "api"),
        env=env,
    )
    next_bin = ROOT_DIR / "apps" / "web" / "node_modules" / ".bin" / ("next.cmd" if os.name == "nt" else "next")
    web_cmd = (
        [str(next_bin), "dev", "--port", str(web_port)]
        if next_bin.exists()
        else [*pnpm_cmd, "--filter", "@vectra/web", "exec", "next", "dev", "--port", str(web_port)]
    )
    web_proc = subprocess.Popen(
        web_cmd,
        cwd=str(ROOT_DIR / "apps" / "web") if next_bin.exists() else str(ROOT_DIR),
        env=env,
    )
    try:
        return web_proc.wait()
    except KeyboardInterrupt:
        print("\n[vectra-cli] Stopping local dev services...")
        return 0
    finally:
        api_proc.terminate()
        web_proc.terminate()


def cmd_infra_up() -> int:
    """Start local data, Redis, Temporal, and sovereign LLM containers via Compose."""
    return _run([*_compose_cmd(), "-f", "docker-compose.yml", "up", "-d"], cwd=ROOT_DIR)


def cmd_infra_down() -> int:
    """Stop local data, Redis, Temporal, and sovereign LLM containers."""
    return _run([*_compose_cmd(), "-f", "docker-compose.yml", "down"], cwd=ROOT_DIR)


def cmd_deploy_up() -> int:
    """Build and launch the full containerized VECTRA production stack."""
    return _run(
        [*_compose_cmd(), "-f", "docker-compose.yml", "-f", "docker-compose.prod.yml", "up", "-d", "--build"],
        cwd=ROOT_DIR,
    )


def cmd_deploy_down() -> int:
    """Tear down the full containerized VECTRA production stack."""
    return _run(
        [*_compose_cmd(), "-f", "docker-compose.yml", "-f", "docker-compose.prod.yml", "down"],
        cwd=ROOT_DIR,
    )


__all__ = [
    "ROOT_DIR",
    "SCRIPT_DIR",
    "VENV_DIR",
    "_compose_cmd",
    "_find_free_port",
    "_pnpm_cmd",
    "_run",
    "_venv_python",
    "_venv_ready",
    "cmd_api",
    "cmd_deploy_down",
    "cmd_deploy_up",
    "cmd_dev",
    "cmd_infra_down",
    "cmd_infra_up",
    "cmd_worker",
]
