"""Model Ecosystem Contextualization Tests — Popular Business & Top 3 OSS Models (`tests/test_model_ecosystem_s4.py`)."""
from __future__ import annotations

import asyncio
import io
import sys
from pathlib import Path

import httpx
from pptx import Presentation

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "api", ROOT_DIR / "apps" / "workers"):
    if str(extra_path) not in sys.path:
        sys.path.insert(0, str(extra_path))

from auth import create_tenant_token  # noqa: E402
from llm_policy import LocalLLMConfig, get_active_llm_config, set_active_llm_config  # noqa: E402
from main import app  # noqa: E402
from model_ecosystem import (  # noqa: E402
    DEFAULT_MODEL_ECOSYSTEM,
    ModelEcosystemProfile,
    format_model_context_guidance,
    resolve_model_context_profiles,
)
from report_synthesis import build_rag_synthesis_prompts  # noqa: E402
from state_store import VectraStateStore, reset_state_store  # noqa: E402
from tasks import CURATED_COLLECTOR_PACKS  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402


async def _ensure_seeded() -> None:
    await init_db_schema()
    async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
        await seed_database(session)


def test_model_ecosystem_endpoints_crud_refresh_and_strict_auth(tmp_path: Path, monkeypatch) -> None:
    """GET/PUT/refresh /api/models/ecosystem works without API keys in dev mode and enforces Bearer auth in strict mode."""
    reset_state_store(VectraStateStore(redis_url="", state_file=tmp_path / "model_eco_state.json"))

    async def _exercise() -> None:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            r_get = await client.get("/api/models/ecosystem?tenant_user_id=erik&tenant_org_id=vectra-advisory")
            assert r_get.status_code == 200
            data = r_get.json()
            assert [m["id"] for m in data["business_models"]] == [
                "openai-gpt",
                "anthropic-claude",
                "google-gemini",
            ]
            assert [m["id"] for m in data["oss_top3_models"]] == [
                "oss-qwen",
                "oss-deepseek",
                "oss-llama",
            ]
            assert "VECTRA_BLOCK_COMMERCIAL_LLMS=true" in data["sovereign_runtime_note"]

            # Customize a profile for Erik -> persists for Erik, isolated from other_consultant
            custom_models = list(data["all_models"])
            custom_models[0] = {**custom_models[0], "latest_signal": "Custom Erik Q4 Azure OpenAI benchmark"}
            r_put = await client.put(
                "/api/models/ecosystem?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={"models": custom_models},
            )
            assert r_put.status_code == 200
            assert r_put.json()["business_models"][0]["latest_signal"] == "Custom Erik Q4 Azure OpenAI benchmark"

            r_other = await client.get(
                "/api/models/ecosystem?tenant_user_id=other_consultant&tenant_org_id=other-org"
            )
            assert r_other.status_code == 200
            assert r_other.json()["business_models"][0]["latest_signal"] != "Custom Erik Q4 Azure OpenAI benchmark"

            # Keyless curated refresh succeeds offline
            r_ref = await client.post(
                "/api/models/ecosystem/refresh?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={"allow_live_http": False},
            )
            assert r_ref.status_code == 200
            assert r_ref.json()["total_models"] == 6

            # Strict auth blocks unsigned access and permits valid Bearer tokens
            monkeypatch.setenv("VECTRA_AUTH_MODE", "strict")
            monkeypatch.setenv("VECTRA_AUTH_SECRET", "s4-strict-test-secret")
            assert (await client.get("/api/models/ecosystem")).status_code == 401
            tok = create_tenant_token("erik", "vectra-advisory")
            assert (
                await client.get("/api/models/ecosystem", headers={"Authorization": f"Bearer {tok}"})
            ).status_code == 200

    asyncio.run(_exercise())


def test_model_context_contextualizes_reports_pptx_memo_boardroom_and_preserves_sovereign_guard(
    tmp_path: Path,
) -> None:
    """Popular Business vs Top 3 OSS context changes report outputs, embeds in .md/.pptx/Boardroom, and keeps LLM local-only."""
    reset_state_store(VectraStateStore(redis_url="", state_file=tmp_path / "model_reports_state.json"))
    prev_llm_cfg = get_active_llm_config()
    set_active_llm_config(
        LocalLLMConfig(
            provider="ollama",
            base_url="http://127.0.0.1:1",
            model=prev_llm_cfg.model,
            embedding_model=prev_llm_cfg.embedding_model,
            timeout_seconds=0.5,
            block_commercial_models=True,
        )
    )

    async def _exercise() -> None:
        await _ensure_seeded()
        node_ids = [
            "node-jpm-agentic-kyc",
            "node-vllm-disaggregated-serving",
            "node-eu-ai-act-gpai-audit",
            "node-mcp-enterprise-gateway",
        ]
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            r_biz = await client.post(
                "/api/reports?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "title": "Enterprise Architecture — Popular Business Models",
                    "prompt": "Compare enterprise deployment architecture, latency, and governance tradeoffs.",
                    "variant_lens": "cto",
                    "industry_vertical": "Financial Services",
                    "node_ids": node_ids,
                    "model_context": ["business_popular"],
                },
            )
            assert r_biz.status_code == 200
            biz_report = r_biz.json()
            assert biz_report["model_context"] == ["openai-gpt", "anthropic-claude", "google-gemini"]
            assert biz_report["synthesis"]["commercial_models_blocked"] is True
            assert "Popular Business Models" in biz_report["synthesis"]["executive_answer"]

            r_oss = await client.post(
                "/api/reports?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "title": "Sovereign Architecture — Top 3 OSS Models",
                    "prompt": "Compare enterprise deployment architecture, latency, and governance tradeoffs.",
                    "variant_lens": "cto",
                    "industry_vertical": "Financial Services",
                    "node_ids": node_ids,
                    "model_context": ["oss_top3"],
                },
            )
            assert r_oss.status_code == 200
            oss_report = r_oss.json()
            assert oss_report["model_context"] == ["oss-qwen", "oss-deepseek", "oss-llama"]
            assert oss_report["synthesis"]["commercial_models_blocked"] is True
            assert "Top 3 OSS Models" in oss_report["synthesis"]["executive_answer"]
            assert biz_report["synthesis"]["executive_answer"] != oss_report["synthesis"]["executive_answer"]
            assert biz_report["synthesis"]["contrarian_risks"] != oss_report["synthesis"]["contrarian_risks"]

            # Export Memo + PPTX + Boardroom session with Top 3 OSS model context
            export_body = {
                "deck_title": oss_report["title"],
                "node_ids": oss_report["node_ids"],
                "variant_lens": oss_report["variant_lens"],
                "industry_vertical": oss_report["industry_vertical"],
                "copilot_synthesis": oss_report["synthesis"]["executive_answer"],
                "report_scheme": oss_report["report_scheme"],
                "report_prompt": oss_report["prompt"],
                "key_findings": oss_report["synthesis"]["architectural_implications"],
                "risks": oss_report["synthesis"]["contrarian_risks"],
                "actions_90_day": oss_report["synthesis"]["recommended_90_day_actions"],
                "model_context": oss_report["model_context"],
            }
            r_md = await client.post(
                "/api/export/brief?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json=export_body,
            )
            assert r_md.status_code == 200
            assert "Model Ecosystem Context" in r_md.text
            assert "Top 3 OSS Models (#1 Qwen, #2 DeepSeek, #3 Llama)" in r_md.text

            r_pptx = await client.post(
                "/api/export/pptx?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json=export_body,
            )
            assert r_pptx.status_code == 200
            prs = Presentation(io.BytesIO(r_pptx.content))
            s1_text = "\n".join(s.text for s in prs.slides[0].shapes if getattr(s, "has_text_frame", False))
            s2_text = "\n".join(s.text for s in prs.slides[1].shapes if getattr(s, "has_text_frame", False))
            assert "Top 3 OSS Models" in s1_text
            assert "Top 3 OSS Models" in s2_text

            r_pres = await client.post(
                "/api/present/session?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "title": oss_report["title"],
                    "node_ids": oss_report["node_ids"],
                    "variant_lens": oss_report["variant_lens"],
                    "industry_vertical": oss_report["industry_vertical"],
                    "copilot_synthesis": oss_report["synthesis"]["executive_answer"],
                    "report_scheme": oss_report["report_scheme"],
                    "report_prompt": oss_report["prompt"],
                    "key_findings": oss_report["synthesis"]["architectural_implications"],
                    "risks": oss_report["synthesis"]["contrarian_risks"],
                    "actions_90_day": oss_report["synthesis"]["recommended_90_day_actions"],
                    "model_context": oss_report["model_context"],
                },
            )
            assert r_pres.status_code == 200
            pres_data = r_pres.json()
            assert pres_data["model_context"] == ["oss-qwen", "oss-deepseek", "oss-llama"]
            assert pres_data["model_context_label"] == "Top 3 OSS Models (#1 Qwen, #2 DeepSeek, #3 Llama)"

    try:
        asyncio.run(_exercise())
    finally:
        set_active_llm_config(prev_llm_cfg)


def test_rag_prompt_and_keyless_collector_include_business_and_top3_oss_models() -> None:
    """Live local-LLM RAG prompt builder and keyless collector pack include Business & Top 3 OSS context."""
    catalog = [ModelEcosystemProfile(**m) for m in DEFAULT_MODEL_ECOSYSTEM]
    profs, ids, label = resolve_model_context_profiles(["business_popular", "oss-qwen"], catalog)
    assert ids == ["openai-gpt", "anthropic-claude", "google-gemini", "oss-qwen"]
    guidance = format_model_context_guidance(profs)
    sys_p, user_p = build_rag_synthesis_prompts(
        question="Benchmark agentic TCO",
        variant_lens="cto",
        lens_label="CTO Architecture",
        report_scheme="architecture_tco",
        eff_nodes=[],
        eff_edges=[],
        eff_citations=[],
        eff_notes=[],
        model_context_block=guidance,
        model_context_label=label,
    )
    assert "Active Model Ecosystem Context" in sys_p
    assert "ACTIVE MODEL ECOSYSTEM CONTEXT" in user_p
    assert "OpenAI GPT" in user_p and "Qwen" in user_p

    assert "model_ecosystem_benchmarks" in CURATED_COLLECTOR_PACKS
    pack = CURATED_COLLECTOR_PACKS["model_ecosystem_benchmarks"]
    assert len(pack["feed_urls"]) >= 3
