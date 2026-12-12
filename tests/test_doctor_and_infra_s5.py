"""Slice S5 Infrastructure, Doctor CLI & Review Gate Modularity Tests (`tests/test_doctor_and_infra_s5.py`)."""
from __future__ import annotations

import json
import subprocess
import sys
import tomllib
from pathlib import Path

import yaml

ROOT_DIR = Path(__file__).resolve().parents[1]
SCRIPTS_DIR = ROOT_DIR / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from review_gates import (  # noqa: E402
    REQUIRED_RLS_TABLES,
    REQUIRED_UI_DOM_IDS,
    TARGET_LOC_BUDGET,
    _iter_authored_files,
    audit_file_line_budgets,
    run_review_gates,
)


def test_vectra_cli_doctor_exits_zero_and_reports_core_and_optional_checks() -> None:
    """`vectra_cli.py doctor` must exit 0 on a healthy workspace and report core + optional diagnostics."""
    proc = subprocess.run(
        [sys.executable, str(SCRIPTS_DIR / "vectra_cli.py"), "doctor"],
        cwd=str(ROOT_DIR),
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert proc.returncode == 0, f"doctor exited {proc.returncode}:\n{proc.stdout}\n{proc.stderr}"
    out = proc.stdout
    for expected in (
        "VECTRA Workspace Doctor",
        "Python/.venv:",
        "uv:",
        "Node.js:",
        ".env:",
        "DB (",
        "LOC budget:",
        "Ollama/LLM (optional):",
        "Container runtime (optional):",
        "0 failure(s)",
    ):
        assert expected in out, f"Missing expected doctor output line '{expected}' in:\n{out}"


def test_container_configs_use_ollama_service_and_never_hardcode_localhost_11434() -> None:
    """Compose files and LiteLLM config must route containerized Ollama via `ollama:11434`, never `localhost:11434`."""
    compose_dev_raw = (ROOT_DIR / "docker-compose.yml").read_text(encoding="utf-8")
    compose_prod_raw = (ROOT_DIR / "docker-compose.prod.yml").read_text(encoding="utf-8")
    litellm_raw = (ROOT_DIR / "litellm_config.yaml").read_text(encoding="utf-8")

    for label, raw in (
        ("docker-compose.yml", compose_dev_raw),
        ("docker-compose.prod.yml", compose_prod_raw),
        ("litellm_config.yaml", litellm_raw),
    ):
        assert "localhost:11434" not in raw, f"{label} must not hardcode localhost:11434"
        assert ":?" not in raw, f"{label} must not require optional credentials with ':?' syntax"

    compose_dev = yaml.safe_load(compose_dev_raw)
    compose_prod = yaml.safe_load(compose_prod_raw)
    litellm_cfg = yaml.safe_load(litellm_raw)

    litellm_env = compose_dev["services"]["litellm-local"]["environment"]
    assert "http://ollama:11434" in str(litellm_env["OLLAMA_API_BASE"])
    assert "http://ollama:11434" in str(litellm_env["VECTRA_LLM_BASE_URL"])

    for svc_name in ("vectra-api", "vectra-worker"):
        svc_env = compose_prod["services"][svc_name]["environment"]
        assert "http://ollama:11434" in str(svc_env["OLLAMA_API_BASE"])
        assert "http://ollama:11434" in str(svc_env["VECTRA_LLM_BASE_URL"])

    ollama_entries = [m for m in litellm_cfg["model_list"] if str(m["model_name"]).startswith("ollama/")]
    assert len(ollama_entries) >= 4
    for entry in ollama_entries:
        assert entry["litellm_params"]["api_base"] == "os.environ/OLLAMA_API_BASE"


def test_gate2_covers_dockerfile_variants_including_dockerfile_postgres(tmp_path: Path) -> None:
    """Gate 2 LOC scanner must include `packages/db/Dockerfile.postgres` and fail oversized `Dockerfile.*` files."""
    authored_rel = {p.relative_to(ROOT_DIR).as_posix() for p in _iter_authored_files(ROOT_DIR)}
    assert "packages/db/Dockerfile.postgres" in authored_rel
    assert "apps/api/Dockerfile" in authored_rel
    assert "apps/web/Dockerfile" in authored_rel

    oversized_df = tmp_path / "Dockerfile.custom"
    oversized_df.write_text("\n".join(f"# line {i}" for i in range(425)) + "\n", encoding="utf-8")
    ok, count, detail = audit_file_line_budgets(tmp_path)
    assert count == 1
    assert ok is False
    assert "Dockerfile.custom" in detail


def test_gate5_fails_explicitly_when_tsc_binary_missing(tmp_path: Path, capsys) -> None:
    """Gate 5 must return non-zero (fail) instead of silently passing when the local `tsc` binary is absent."""
    for rel in (
        "README.md",
        "packages/db/README.md",
        "apps/api/README.md",
        "apps/workers/README.md",
        "apps/web/README.md",
    ):
        p = tmp_path / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text("# Doc\n\n## Table of Contents\n- Overview\n", encoding="utf-8")
    (tmp_path / "AGENTS.md").write_text("# Rules\nBudget: 350 lines.\n", encoding="utf-8")

    rls_sql = tmp_path / "packages" / "db" / "sql" / "init_extensions_and_rls.sql"
    rls_sql.parent.mkdir(parents=True, exist_ok=True)
    rls_sql.write_text(
        "\n".join(
            f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY;\nALTER TABLE {t} FORCE ROW LEVEL SECURITY;"
            for t in REQUIRED_RLS_TABLES
        )
        + "\n",
        encoding="utf-8",
    )

    for pkg_dir in ("packages/db/vectra_db", "apps/api", "apps/workers", "scripts"):
        (tmp_path / pkg_dir).mkdir(parents=True, exist_ok=True)

    tsx_file = tmp_path / "apps" / "web" / "src" / "Page.tsx"
    tsx_file.parent.mkdir(parents=True, exist_ok=True)
    tsx_file.write_text(
        "\n".join(f'<div id="{dom_id}" />' for dom_id in REQUIRED_UI_DOM_IDS) + "\n",
        encoding="utf-8",
    )

    rc = run_review_gates(
        root_dir=tmp_path,
        py_bin=sys.executable,
        run_cmd=lambda _cmd, _cwd: 0,
        run_verify=lambda: 0,
        run_tests=lambda: 0,
    )
    out = capsys.readouterr().out
    assert rc == 1
    assert "[FAIL] Gate 5: TypeScript compiler binary missing" in out


def test_task_runners_deduplicated_wired_and_scripts_under_350_loc() -> None:
    """Verify `mise.toml`, `package.json`, `apps/web/package.json`, and core scripts adhere to S5 contracts."""
    mise_cfg = tomllib.loads((ROOT_DIR / "mise.toml").read_text(encoding="utf-8"))
    root_pkg = json.loads((ROOT_DIR / "package.json").read_text(encoding="utf-8"))
    web_pkg = json.loads((ROOT_DIR / "apps" / "web" / "package.json").read_text(encoding="utf-8"))

    assert mise_cfg["tasks"]["check"]["depends"] == ["review"]
    assert "doctor" in mise_cfg["tasks"]
    assert "prune:images" in mise_cfg["tasks"]
    assert "--noUnusedLocals" in mise_cfg["tasks"]["lint:web"]["run"]

    assert root_pkg["scripts"]["check"] == "uv run python scripts/vectra_cli.py review"
    assert root_pkg["scripts"]["doctor"] == "uv run python scripts/vectra_cli.py doctor"
    assert root_pkg["scripts"]["prune:images"] == "uv run python scripts/vectra_cli.py prune-images"

    assert web_pkg["scripts"]["lint"] == "tsc --noEmit --noUnusedLocals"

    for script_name in ("scripts/review_gates.py", "scripts/vectra_cli.py", "scripts/vectra_runtime.py"):
        loc = len((ROOT_DIR / script_name).read_text(encoding="utf-8").splitlines())
        assert loc <= TARGET_LOC_BUDGET, f"{script_name} is {loc} LOC (must be <= {TARGET_LOC_BUDGET})"
