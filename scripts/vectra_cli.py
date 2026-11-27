"""Cross-Platform Team Lifecycle, Code Review, Test, Cleanup & Deployment CLI for VECTRA.

Commands:
  uv run python scripts/vectra_cli.py setup        # Provision CPython .venv, editable packages & pre-commit hook
  uv run python scripts/vectra_cli.py clean        # Clean caches, build artifacts & optional --reset-db
  uv run python scripts/vectra_cli.py review       # Run 6-Gate Architecture, 350+20% LOC Budget, tsc & 14-stage E2E audit
  uv run python scripts/vectra_cli.py verify       # Run 14-stage backend/RLS/KMS/MCP/LLM/PPTX verification suite
  uv run python scripts/vectra_cli.py test         # Run automated pytest HTTP, security, DB & worker test suite
  uv run python scripts/vectra_cli.py instantiate  # Zero-to-verified instantiation (setup + pnpm + review)
  uv run python scripts/vectra_cli.py dev          # Launch FastAPI (:8000) + Next.js 15 (:3000) concurrently
  uv run python scripts/vectra_cli.py infra-up     # Start data/LLM containers via Rancher Desktop
  uv run python scripts/vectra_cli.py infra-down   # Stop data/LLM containers
  uv run python scripts/vectra_cli.py deploy-up    # Build & launch full containerized product stack
  uv run python scripts/vectra_cli.py deploy-down  # Tear down full containerized product stack
  uv run python scripts/vectra_cli.py prune-images # Prune dangling & >2 old container image versions/repo
  uv run python scripts/vectra_cli.py api          # Run FastAPI server locally on port 8000
  uv run python scripts/vectra_cli.py worker       # Run Temporal.io worker locally
"""
from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from review_gates import run_review_gates  # noqa: E402
from vectra_runtime import (  # noqa: E402
    ROOT_DIR,
    VENV_DIR,
    _compose_cmd,
    _find_free_port,
    _pnpm_cmd,
    _run,
    _venv_python,
    _venv_ready,
    cmd_api,
    cmd_deploy_down,
    cmd_deploy_up,
    cmd_dev,
    cmd_infra_down,
    cmd_infra_up,
    cmd_prune_images,
    cmd_worker,
)


def _install_local_pre_commit_hook() -> None:
    """Install a cross-platform .git/hooks/pre-commit hook enforcing the 6-gate review + LOC budget."""
    hooks_dir = ROOT_DIR / ".git" / "hooks"
    if not hooks_dir.exists():
        return
    hook_file = hooks_dir / "pre-commit"
    hook_script = (
        "#!/usr/bin/env sh\n"
        "# VECTRA Local Pre-Commit Gate (6-Gate Review, 350+20% LOC Budget & 14-Stage Verification)\n"
        'echo "[vectra pre-commit] Running local 6-Gate Review (incl. 350+20% LOC budget) & 14-Stage Verification..."\n'
        "uv run python scripts/vectra_cli.py review\n"
    )
    try:
        hook_file.write_text(hook_script, encoding="utf-8")
        hook_file.chmod(0o755)
    except OSError:
        pass


def cmd_setup() -> int:
    """Provision .venv via uv, install editable packages, and wire local git pre-commit hook."""
    _install_local_pre_commit_hook()
    _run(["uv", "python", "install"])
    _run(["uv", "python", "upgrade"])

    if not VENV_DIR.exists():
        rc = _run(["uv", "venv", "--python-preference", "only-managed", str(VENV_DIR)])
        if rc != 0:
            rc = _run(["uv", "venv", str(VENV_DIR)])
            if rc != 0:
                return rc
    py = _venv_python()
    return _run(
        [
            "uv", "pip", "install", "--python", py, "greenlet", "pytest",
            "-e", f"{ROOT_DIR / 'packages' / 'db'}[postgres]",
            "-e", f"{ROOT_DIR / 'apps' / 'api'}[redis]",
            "-e", str(ROOT_DIR / "apps" / "workers"),
        ]
    )


def cmd_clean() -> int:
    """Remove transient build caches, bytecode, and scratch files across the monorepo."""
    reset_db = "--reset-db" in sys.argv
    dir_patterns = {"__pycache__", ".pytest_cache", ".ruff_cache", ".turbo", ".egg-info"}
    removed_count = 0

    for path in ROOT_DIR.rglob("*"):
        if ".venv" in path.parts or "node_modules" in path.parts or ".git" in path.parts:
            continue
        if path.is_dir() and (path.name in dir_patterns or path.name.endswith(".egg-info")):
            shutil.rmtree(path, ignore_errors=True)
            removed_count += 1
        elif path.is_file() and path.name.endswith(".tsbuildinfo"):
            path.unlink(missing_ok=True)
            removed_count += 1

    for stale in (ROOT_DIR / "vectra-main.bundle", ROOT_DIR / ".github" / "workflows"):
        if stale.exists():
            shutil.rmtree(stale, ignore_errors=True) if stale.is_dir() else stale.unlink(missing_ok=True)
            removed_count += 1

    if reset_db:
        sqlite_db = ROOT_DIR / "packages" / "db" / "vectra_intel.db"
        if sqlite_db.exists():
            sqlite_db.unlink()
            print("[vectra-cli] Reset local SQLite fallback database (vectra_intel.db).")

    print(f"[PASS] Cleaned {removed_count} transient cache/artifact directories.")
    if "--prune-images" in sys.argv:
        return cmd_prune_images()
    return 0


def _ensure_venv() -> int:
    if _venv_ready():
        return 0
    print("[vectra-cli] Local .venv not yet provisioned — running 'setup' automatically...")
    return cmd_setup()


def cmd_verify() -> int:
    """Run 14-stage end-to-end verification suite."""
    rc = _ensure_venv()
    if rc != 0:
        return rc
    return _run([_venv_python(), str(ROOT_DIR / "packages" / "db" / "verify_vectra_stack.py")])


def cmd_test(extra_args: list[str] | None = None) -> int:
    """Run pytest suite under `tests/` using workspace `.venv` Python if pytest is installed."""
    rc = _ensure_venv()
    if rc != 0:
        return rc
    tests_dir = ROOT_DIR / "tests"
    if not tests_dir.exists():
        print(f"[FAIL] Test directory not found: {tests_dir}")
        return 1
    py = _venv_python()
    probe = subprocess.run(
        [py, "-m", "pytest", "--version"],
        cwd=str(ROOT_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if probe.returncode != 0:
        print(
            "[vectra-cli] pytest is not installed in .venv. "
            f"Install with: uv pip install --python {py} pytest"
        )
        return 1
    pytest_args = list(extra_args) if extra_args is not None else sys.argv[2:]
    rc = _run([py, "-m", "pytest", str(tests_dir), *pytest_args], cwd=ROOT_DIR)
    if rc != 0:
        return rc

    web_tests_dir = ROOT_DIR / "apps" / "web" / "tests"
    node_bin = shutil.which("node")
    if node_bin and web_tests_dir.exists() and any(web_tests_dir.glob("*.test.ts")):
        web_test_files = sorted(str(p) for p in web_tests_dir.glob("*.test.ts"))
        rc = _run([node_bin, "--test", *web_test_files], cwd=ROOT_DIR / "apps" / "web")
    return rc


def cmd_review() -> int:
    """Execute full 6-Gate Team Code Review, Modularity, Security & Automated Test Audit."""
    _install_local_pre_commit_hook()
    rc = _ensure_venv()
    if rc != 0:
        return rc
    return run_review_gates(
        root_dir=ROOT_DIR,
        py_bin=_venv_python(),
        run_cmd=_run,
        run_verify=cmd_verify,
        run_tests=lambda: cmd_test([]),
    )


def cmd_instantiate() -> int:
    """One-command zero-to-verified product instantiation for any team member."""
    print("[vectra-cli] Instantiating VECTRA workspace...")
    env_file, env_example = ROOT_DIR / ".env", ROOT_DIR / ".env.example"
    if not env_file.exists() and env_example.exists():
        shutil.copyfile(env_example, env_file)
        print("[vectra-cli] Created .env from .env.example")

    rc = cmd_setup()
    if rc != 0:
        return rc
    if not (ROOT_DIR / "node_modules").exists():
        rc = _run([*_pnpm_cmd(), "install", "--ignore-scripts"], cwd=ROOT_DIR)
        if rc != 0:
            return rc
    return cmd_review()


def cmd_disable_gh_actions() -> int:
    """Disable GitHub Actions at the GitHub repository settings level via `gh api`."""
    gh_bin = shutil.which("gh")
    if not gh_bin:
        print("[FAIL] GitHub CLI ('gh') not found on PATH.")
        return 1
    rc = _run([gh_bin, "api", "-X", "PUT", "repos/lithix-src/vectra/actions/permissions", "-F", "enabled=false"])
    if rc == 0:
        print("[PASS] Disabled GitHub Actions on lithix-src/vectra (enabled=false).")
        _run([gh_bin, "api", "repos/lithix-src/vectra/actions/permissions"])
    return rc


def main() -> int:
    action = sys.argv[1] if len(sys.argv) > 1 else "help"
    dispatch = {
        "setup": cmd_setup,
        "clean": cmd_clean,
        "review": cmd_review,
        "verify": cmd_verify,
        "test": cmd_test,
        "instantiate": cmd_instantiate,
        "dev": lambda: cmd_dev(_ensure_venv),
        "api": lambda: cmd_api(_ensure_venv),
        "worker": lambda: cmd_worker(_ensure_venv),
        "infra-up": cmd_infra_up,
        "infra-down": cmd_infra_down,
        "deploy-up": cmd_deploy_up,
        "deploy-down": cmd_deploy_down,
        "prune-images": lambda: cmd_prune_images(all_repos="--all-repos" in sys.argv),
        "disable-gh-actions": cmd_disable_gh_actions,
    }
    if action not in dispatch:
        print(
            "Usage: uv run python scripts/vectra_cli.py "
            "[setup|clean|review|verify|test|instantiate|dev|api|worker|infra-up|infra-down|deploy-up|deploy-down|prune-images|disable-gh-actions]"
        )
        return 0
    return dispatch[action]()


__all__ = [
    "ROOT_DIR", "VENV_DIR", "_compose_cmd", "_find_free_port", "_pnpm_cmd", "_run",
    "_venv_python", "_venv_ready", "cmd_api", "cmd_clean", "cmd_deploy_down",
    "cmd_deploy_up", "cmd_dev", "cmd_disable_gh_actions", "cmd_infra_down",
    "cmd_infra_up", "cmd_instantiate", "cmd_prune_images", "cmd_review", "cmd_setup", "cmd_test",
    "cmd_verify", "cmd_worker", "main",
]

if __name__ == "__main__":
    raise SystemExit(main())
