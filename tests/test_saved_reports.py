"""Saveable Prompted Reports & Prompt-Responsive Synthesis Tests (`tests/test_saved_reports.py`)."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "api", ROOT_DIR / "apps" / "workers"):
    if str(extra_path) not in sys.path:
        sys.path.insert(0, str(extra_path))

from main import app  # noqa: E402
from state_store import VectraStateStore, reset_state_store  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402


async def _ensure_seeded() -> None:
    await init_db_schema()
    async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
        await seed_database(session)


def test_saved_reports_produce_distinct_prompted_outputs_and_persist_crud(tmp_path: Path) -> None:
    """Two different prompted reports generate distinct schemes/outputs, regenerate on edit, and isolate tenants."""
    state_file = tmp_path / "saved_reports_state.json"
    reset_state_store(VectraStateStore(redis_url="", state_file=state_file))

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
            r_md = await client.post(
                "/api/export/brief?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "deck_title": regen["title"],
                    "node_ids": regen["node_ids"],
                    "variant_lens": regen["variant_lens"],
                    "industry_vertical": regen["industry_vertical"],
                    "copilot_synthesis": regen["synthesis"]["executive_answer"],
                    "report_prompt": regen["prompt"],
                    "key_findings": regen["synthesis"]["architectural_implications"],
                    "risks": regen["synthesis"]["contrarian_risks"],
                    "actions_90_day": regen["synthesis"]["recommended_90_day_actions"],
                },
            )
            assert r_md.status_code == 200
            md_body = r_md.text
            assert "Vendor Hype vs. Builder Reality" in md_body
            assert "Report-Specific Key Findings" in md_body
            assert "Claim-vs.-Reality Assessment" in md_body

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

    asyncio.run(_exercise())
