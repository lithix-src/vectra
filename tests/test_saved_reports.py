"""Saveable Prompted Reports & Prompt-Responsive Synthesis Tests (`tests/test_saved_reports.py`)."""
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

from llm_policy import LocalLLMConfig, get_active_llm_config, set_active_llm_config  # noqa: E402
from llm_runtime import CopilotLLMGeneration, generate_local_rag_synthesis  # noqa: E402
from main import app  # noqa: E402
from mcp_tools import mcp_gateway  # noqa: E402
from report_synthesis import build_rag_synthesis_prompts  # noqa: E402
from state_store import VectraStateStore, reset_state_store  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402


async def _ensure_seeded() -> None:
    await init_db_schema()
    async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
        await seed_database(session)


def test_saved_reports_produce_distinct_prompted_outputs_and_persist_crud(tmp_path: Path) -> None:
    """Two different prompted reports generate distinct schemes/outputs, export report-specific .pptx/Boardroom, and isolate tenants."""
    state_file = tmp_path / "saved_reports_state.json"
    reset_state_store(VectraStateStore(redis_url="", state_file=state_file))
    prev_llm_cfg = get_active_llm_config()
    # Keep deterministic fallback hermetic even when live local Ollama is reachable on localhost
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
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            node_ids = [
                "node-jpm-agentic-kyc",
                "node-vllm-disaggregated-serving",
                "node-eu-ai-act-gpai-audit",
                "node-mcp-enterprise-gateway",
            ]

            # 1. Create Governance & Risk report
            r_gov = await client.post(
                "/api/reports?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "title": "Q4 EU AI Act & SR 11-7 Audit",
                    "prompt": "Assess EU AI Act Annex IV, OCC SR 11-7, and MCP OAuth security governance risks.",
                    "variant_lens": "contrarian",
                    "industry_vertical": "Financial Services",
                    "node_ids": node_ids,
                },
            )
            assert r_gov.status_code == 200
            gov_report = r_gov.json()
            assert gov_report["report_scheme"] == "governance_audit"
            assert "Governance & Risk Readout" in gov_report["synthesis"]["executive_answer"]

            # 2. Create Architecture & TCO report -> genuinely distinct scheme, thesis & 90-day plan
            r_arch = await client.post(
                "/api/reports?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "title": "GPU Inference Latency & KV-Cache TCO",
                    "prompt": "Analyze disaggregated vLLM and SGLang KV-cache p99 latency and GPU cluster TCO.",
                    "variant_lens": "cto",
                    "industry_vertical": "All Verticals",
                    "node_ids": node_ids,
                },
            )
            assert r_arch.status_code == 200
            arch_report = r_arch.json()
            assert arch_report["report_scheme"] == "architecture_tco"
            assert "Architecture & TCO Synthesis" in arch_report["synthesis"]["executive_answer"]
            assert gov_report["synthesis"]["executive_answer"] != arch_report["synthesis"]["executive_answer"]
            assert gov_report["synthesis"]["recommended_90_day_actions"] != arch_report["synthesis"]["recommended_90_day_actions"]

            # 3. Reload store from disk -> both reports persist
            reset_state_store(VectraStateStore(redis_url="", state_file=state_file))
            r_list = await client.get("/api/reports?tenant_user_id=erik&tenant_org_id=vectra-advisory")
            assert r_list.status_code == 200 and r_list.json()["count"] == 2

            # 4. Edit prompt & regenerate -> scheme & output auto-redetect to Claim vs. Reality
            r_patch = await client.patch(
                f"/api/reports/{arch_report['report_id']}?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "title": "Vendor Hype vs. Builder Reality",
                    "prompt": "Compare vendor claims against builder field reality and audited production proof.",
                    "regenerate": True,
                },
            )
            assert r_patch.status_code == 200
            regen = r_patch.json()
            assert regen["title"] == "Vendor Hype vs. Builder Reality"
            assert regen["report_scheme"] == "claim_comparison"
            assert "Claim-vs.-Reality Assessment" in regen["synthesis"]["executive_answer"]

            # 5. Export Markdown Memo for that exact saved report -> includes its custom title, prompt & findings
            export_payload = {
                "deck_title": regen["title"],
                "node_ids": regen["node_ids"],
                "variant_lens": regen["variant_lens"],
                "industry_vertical": regen["industry_vertical"],
                "copilot_synthesis": regen["synthesis"]["executive_answer"],
                "report_scheme": regen["report_scheme"],
                "report_prompt": regen["prompt"],
                "key_findings": regen["synthesis"]["architectural_implications"],
                "risks": regen["synthesis"]["contrarian_risks"],
                "actions_90_day": regen["synthesis"]["recommended_90_day_actions"],
            }
            r_md = await client.post(
                "/api/export/brief?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json=export_payload,
            )
            assert r_md.status_code == 200
            md_body = r_md.text
            assert "Vendor Hype vs. Builder Reality" in md_body
            assert "Report-Specific Key Findings" in md_body
            assert "Claim-vs.-Reality Assessment" in md_body

            # 5b. Export .pptx Slides for that exact saved report -> embeds prompt, findings, risks, dynamic Slide 5 actions & tenant scope
            r_pptx = await client.post(
                "/api/export/pptx?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json=export_payload,
            )
            assert r_pptx.status_code == 200
            prs = Presentation(io.BytesIO(r_pptx.content))
            assert len(prs.slides) == 5
            slide_texts = [
                "\n".join(shape.text for shape in slide.shapes if getattr(shape, "has_text_frame", False))
                for slide in prs.slides
            ]
            assert "CLAIM COMPARISON" in slide_texts[0]
            assert "Compare vendor claims against builder field reality" in slide_texts[0]
            assert "erik@vectra-advisory" in slide_texts[0]
            assert "Erik (VECTRA OS)" not in slide_texts[0]
            assert "Claim-vs.-Reality Assessment" in slide_texts[1]
            assert "Report-Specific Risks & Mitigations" in slide_texts[3]
            assert "Benchmark vendor PoCs" in slide_texts[4]

            # 5c. Boardroom presentation session persists & returns report-specific fields
            r_pres = await client.post(
                "/api/present/session?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "title": regen["title"],
                    "node_ids": regen["node_ids"],
                    "variant_lens": regen["variant_lens"],
                    "industry_vertical": regen["industry_vertical"],
                    "copilot_synthesis": regen["synthesis"]["executive_answer"],
                    "report_scheme": regen["report_scheme"],
                    "report_prompt": regen["prompt"],
                    "key_findings": regen["synthesis"]["architectural_implications"],
                    "risks": regen["synthesis"]["contrarian_risks"],
                    "actions_90_day": regen["synthesis"]["recommended_90_day_actions"],
                },
            )
            assert r_pres.status_code == 200
            pres_id = r_pres.json()["session_id"]
            r_pres_get = await client.get(
                f"/api/present/{pres_id}?tenant_user_id=erik&tenant_org_id=vectra-advisory"
            )
            assert r_pres_get.status_code == 200
            pres_body = r_pres_get.json()
            assert pres_body["report_scheme"] == "claim_comparison"
            assert pres_body["report_prompt"] == regen["prompt"]
            assert pres_body["key_findings"] == regen["synthesis"]["architectural_implications"]
            assert pres_body["actions_90_day"] == regen["synthesis"]["recommended_90_day_actions"]

            # 6. Cross-tenant isolation: foreign user sees 0 reports and cannot patch/delete Erik's report
            assert (
                await client.get("/api/reports?tenant_user_id=other_consultant&tenant_org_id=other-org")
            ).json()["count"] == 0
            assert (
                await client.delete(
                    f"/api/reports/{gov_report['report_id']}?tenant_user_id=other_consultant&tenant_org_id=other-org"
                )
            ).status_code == 404

            # 7. Owner delete cleans up cleanly
            r_del = await client.delete(
                f"/api/reports/{gov_report['report_id']}?tenant_user_id=erik&tenant_org_id=vectra-advisory"
            )
            assert r_del.status_code == 200 and r_del.json()["remaining"] == 1

    try:
        asyncio.run(_exercise())
    finally:
        set_active_llm_config(prev_llm_cfg)


def test_live_llm_prompt_embeds_report_scheme_guidance(monkeypatch) -> None:
    """Live local-LLM RAG synthesis must receive explicit report_scheme instructions matching the detected scheme."""
    captured_payloads: list[dict] = []

    class _FakeResponse:
        status_code = 200

        def json(self) -> dict:
            gen = CopilotLLMGeneration(
                executive_answer="Governance & Risk live local-LLM readout with SR 11-7 controls.",
                architectural_implications=["EU AI Act Audit: Annex IV dossier required."],
                contrarian_risks=["MCP stdio exposure: block unproxied local tools."],
                recommended_90_day_actions=[
                    "Days 1-30: Policy Baseline.",
                    "Days 31-60: Zero-Trust MCP Gateway.",
                    "Days 61-90: Audit Sign-Off.",
                ],
            )
            return {"message": {"content": gen.model_dump_json()}}

    class _FakeClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args) -> None:
            return None

        async def post(self, url: str, json: dict):
            captured_payloads.append({"url": url, "json": json})
            return _FakeResponse()

    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)

    async def _exercise() -> None:
        await _ensure_seeded()
        env = await mcp_gateway.build_rag_mcp_envelope(
            node_ids=["node-eu-ai-act-gpai-audit", "node-mcp-enterprise-gateway"],
            vertical="Financial Services",
            tenant_user_id="erik",
            tenant_org_id="vectra-advisory",
        )
        sys_p, user_p = build_rag_synthesis_prompts(
            question="Assess EU AI Act Annex IV and MCP OAuth governance risks.",
            variant_lens="contrarian",
            lens_label="Contrarian Skeptic",
            report_scheme="governance_audit",
            eff_nodes=env.payload["nodes"],
            eff_edges=env.payload["edges"],
            eff_citations=env.payload["citations"],
            eff_notes=[],
        )
        assert "Governance & Risk (governance_audit)" in sys_p
        assert "Reporting Scheme: Governance & Risk (governance_audit)" in user_p

        fallback = CopilotLLMGeneration(
            executive_answer="fallback",
            architectural_implications=[],
            contrarian_risks=[],
            recommended_90_day_actions=[],
        )
        res = await generate_local_rag_synthesis(
            question="Assess EU AI Act Annex IV and MCP OAuth governance risks.",
            variant_lens="contrarian",
            lens_label="Contrarian Skeptic",
            selected_nodes=env.payload["nodes"],
            selected_edges=env.payload["edges"],
            citations_summary=env.payload["citations"],
            notes_included=[],
            fallback_generation=fallback,
            mcp_envelope=env,
            report_scheme="governance_audit",
            config=LocalLLMConfig(provider="ollama", base_url="http://127.0.0.1:11434", model="qwen2.5:14b-instruct"),
        )
        assert res["execution_mode"] == "local_llm"
        assert captured_payloads and "/api/chat" in captured_payloads[0]["url"]
        sent_messages = captured_payloads[0]["json"]["messages"]
        assert "Governance & Risk (governance_audit)" in sent_messages[0]["content"]
        assert "Reporting Scheme: Governance & Risk (governance_audit)" in sent_messages[1]["content"]

    asyncio.run(_exercise())
