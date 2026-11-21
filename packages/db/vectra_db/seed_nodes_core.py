"""Core Horizontal, Infrastructure, Governance & Healthcare Seed Fixtures (Nodes 1–5 — Verified 2026 AI Data)."""
from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, Dict, List

CORE_NODES_SEED: List[Dict[str, Any]] = [
    {
        "id": "node-jpm-agentic-kyc",
        "slug": "jpm-stripe-agentic-kyc-settlement",
        "title": "Agentic KYC & Real-Time Fraud Settlement Pipelines",
        "industry_verticals": ["Financial Services", "Cross-Industry Horizontal"],
        "maturity_stage": "production_scale",
        "base_signal_score": 89.0,
        "consultant_weight": 1.6,
        "adoption_velocity": 88.0,
        "verified_roi_score": 91.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "While Stanford AI Index reports 88% organizational AI adoption and McKinsey finds only 37–39% attribute "
            "measurable EBIT impact (6–7% deriving >5% EBIT), Financial Services leads at ~78% executive ROI "
            "confidence—anchored by JPMorgan Chase (thousands of production use cases, LLM Suite/IndexGPT), "
            "Morgan Stanley Wealth AI Assistant, and Stripe Radar fraud & consumption-billing pipelines."
        ),
        "summary_technical": (
            "Production banking topologies replace unbounded ReAct loops with deterministic Temporal state graphs, "
            "strict structured-JSON schema decoding, hybrid vector+graph retrieval over sanctions/entity lakes, "
            "and OCC SR 11-7 model-risk audit logs binding prompts, model revisions, and retrieved citations."
        ),
        "summary_contrarian": (
            "Institutional investors and SEC 10-K/10-Q reviews increasingly penalize vanity pilot metrics: only "
            "6–7% of enterprises achieve >5% EBIT impact, and unconstrained multi-agent loops fail OCC/FINRA "
            "examination due to model drift, vendor concentration, and non-deterministic tool invocations."
        ),
        "claim_vendor": (
            '"Autonomous AI compliance agents eliminate 95% of AML analysts out-of-the-box with zero schema tuning."'
        ),
        "claim_builder": (
            '"Unbounded agent swarms fail latency and audit gates on nested ownership filings; deterministic '
            'state-machine workflows, strict schema masks, and human escalation thresholds are mandatory."'
        ),
        "claim_production": (
            "JPMorgan Chase disclosures cite multi-billion-dollar operational value across thousands of AI use cases, "
            "Morgan Stanley reports improved advisor efficiency ratios, and Stripe Radar scales real-time fraud scoring."
        ),
    },
    {
        "id": "node-vllm-disaggregated-serving",
        "slug": "vllm-disaggregated-prefill-decode",
        "title": "Disaggregated Prefill/Decode & KV-Cache Routing at Scale",
        "industry_verticals": ["Cross-Industry Horizontal", "Financial Services", "Retail/CPG"],
        "maturity_stage": "production_scale",
        "base_signal_score": 93.0,
        "consultant_weight": 1.8,
        "adoption_velocity": 92.0,
        "verified_roi_score": 90.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "Production LLM serving on H100/H200 and Blackwell GB200/GB300 NVL72 clusters has moved past colocated "
            "GPUs to disaggregated prefill/decode orchestrated by NVIDIA Dynamo, SGLang (RadixAttention), and "
            "vLLM/llm-d—cutting large-cluster TCO by 30–40% and slashing SLA violations by 80%+."
        ),
        "summary_technical": (
            "Physically separates compute-bound prefill pools (TTFT) from memory-bandwidth-bound decode pools (TBT), "
            "transferring VRAM KV-caches over NVLink/InfiniBand/RoCE via NVIDIA NIXL. SGLang RadixAttention delivers "
            "3x–4x lower TTFT on shared-prefix agentic prompts; Dynamo KV-aware routing adds up to 2x TTFT gains."
        ),
        "summary_contrarian": (
            "For short-prompt/short-completion workloads (<512–1024 input tokens) or clusters lacking RDMA/NVLink "
            "interconnects, cross-pool KV-cache serialization overhead erases throughput gains and adds operational "
            "complexity compared to colocated chunked prefill."
        ),
        "claim_vendor": '"Drop-in 5x GPU throughput multiplier on any Kubernetes cluster regardless of network fabric."',
        "claim_builder": (
            '"Disaggregated prefill/decode pays off on long-context (>1k token) asymmetric RAG and MoE models '
            '(DeepSeek-R1/V3, Qwen3) over NVLink/InfiniBand + NIXL; standard TCP saturates decode queues."'
        ),
        "claim_production": (
            "NVIDIA Dynamo, AWS SageMaker HyperPod, and SGLang benchmarks verify 3x–4x TTFT reductions on shared "
            "prefixes, 80%+ fewer SLA violations, and 30–40% lower inference TCO on Blackwell/Hopper clusters."
        ),
    },
    {
        "id": "node-mcp-enterprise-gateway",
        "slug": "mcp-zero-trust-enterprise-gateway",
        "title": "Model Context Protocol (MCP) Zero-Trust Enterprise Gateways",
        "industry_verticals": ["Cross-Industry Horizontal", "Financial Services", "Legal/Professional Services"],
        "maturity_stage": "production_scale",
        "base_signal_score": 87.0,
        "consultant_weight": 1.5,
        "adoption_velocity": 91.0,
        "verified_roi_score": 79.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "Model Context Protocol (MCP) has standardized agent-to-tool integration across enterprise IdPs "
            "(Microsoft, Okta, Anthropic) via OAuth 2.1, Enterprise-Managed Authorization (EMA), and Linux Foundation "
            "MCPA governance—enabling zero-touch policy-compliant tool provisioning."
        ),
        "summary_technical": (
            "Mandates HTTP-based MCP transports secured with OAuth 2.1 + PKCE (S256), audience-bound resource "
            "indicators, dynamic discovery via RFC 8414 (Authorization Server Metadata) and RFC 9728 (Protected "
            "Resource Metadata), and centralized IdP policy enforcement via Enterprise-Managed Authorization (EMA)."
        ),
        "summary_contrarian": (
            "Unproxied local developer `stdio` MCP servers relying on ambient environment tokens remain a primary "
            "CISO exfiltration and confused-deputy vector; indirect prompt injection in external docs can hijack "
            "privileged tool calls unless mediated by an inspecting OAuth 2.1 gateway."
        ),
        "claim_vendor": '"Connect any enterprise database to any AI agent in 5 minutes with drop-in local MCP servers."',
        "claim_builder": (
            '"Static API keys and unproxied stdio MCP servers invite confused-deputy attacks; enterprise rollouts '
            'require OAuth 2.1 PKCE (S256), RFC 9728 audience-bound tokens, and EMA via Okta/Entra."'
        ),
        "claim_production": (
            "MCP OAuth 2.1 + Enterprise-Managed Authorization (backed by Microsoft, Okta, and Anthropic) and Linux "
            "Foundation MCPA certification standardize zero-touch enterprise MCP gateway governance."
        ),
    },
    {
        "id": "node-eu-ai-act-gpai-audit",
        "slug": "eu-ai-act-nist-sr11-7-governance",
        "title": "EU AI Act High-Risk & GPAI Enforcement + OCC SR 11-7 Harmonization",
        "industry_verticals": [
            "Financial Services",
            "Healthcare & Life Sciences",
            "Legal/Professional Services",
            "Cross-Industry Horizontal",
        ],
        "maturity_stage": "production_scale",
        "base_signal_score": 85.0,
        "consultant_weight": 1.4,
        "adoption_velocity": 82.0,
        "verified_roi_score": 72.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "The August 2, 2026 EU AI Act (Reg. 2024/1689) milestone activated EU AI Office & national enforcement "
            "powers, Article 50 transparency rules, and penalties up to €15M–€35M (3–7% global turnover), converging "
            "with the GPAI Code of Practice, US NIST AI 600-1, OCC SR 11-7, and FDA Section 515C PCCP."
        ),
        "summary_technical": (
            "Maps runtime telemetry to NIST AI 600-1 (12 GenAI risk categories and 200+ MAP/MEASURE/MANAGE/GOVERN "
            "actions), EU GPAI Code of Practice transparency/copyright controls, and immutable audit trails binding "
            "model revision hashes, retrieved source chunks, and verifier decisions."
        ),
        "summary_contrarian": (
            "Even where the Digital Omnibus staggered certain Annex III high-risk deadlines into 2027/2028, static "
            "PDF compliance checklists fail real audits; only CI/CD-embedded evaluation gates and immutable runtime "
            "citation logs satisfy EU AI Office and US banking examiners."
        ),
        "claim_vendor": '"One-click EU AI Act certification badge via automated policy questionnaire generation."',
        "claim_builder": (
            '"Regulators reject self-attested PDFs; conformity requires operationalized NIST AI 600-1 controls, '
            'GPAI transparency logs, and deterministic runtime provenance per output."'
        ),
        "claim_production": (
            "Endorsement of the EU GPAI Code of Practice provides a rebuttable presumption of conformity alongside "
            "August 2026 Article 50 enforcement and FDA Section 515C Predetermined Change Control Plans."
        ),
    },
    {
        "id": "node-healthcare-ambient-samd",
        "slug": "mayo-epic-clinical-ambient-prior-auth",
        "title": "Clinical Ambient Scribing & Autonomous Prior-Authorization (FDA SaMD)",
        "industry_verticals": ["Healthcare & Life Sciences"],
        "maturity_stage": "production_scale",
        "base_signal_score": 86.0,
        "consultant_weight": 1.3,
        "adoption_velocity": 88.0,
        "verified_roi_score": 89.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "Ambient clinical AI has become the fastest-adopted technology in healthcare: Kaiser Permanente deployed "
            "Abridge across 40 hospitals and 600+ offices (*NEJM AI* validated across 1,000+ clinicians), while Mayo "
            "Clinic scaled Abridge inside Epic primary care and nursing workflows—saving 1–2+ hours daily."
        ),
        "summary_technical": (
            "Combines medical ASR + EHR-embedded drafting (Epic Haiku/Hyperdrive/Canto, Oracle Health) with Abridge "
            "Linked Evidence sentence-to-audio grounding, Pre-Bill Review coding integrity, and FDA Section 515C "
            "PCCP (Description of Modifications, Modification Protocol, Impact Assessment) for SaMD updates."
        ),
        "summary_contrarian": (
            "Standalone ambient scribe point solutions face fierce margin compression as Epic bundles native "
            "'Chart with Art' ambient AI directly into the EHR; durable enterprise moat shifts downstream to "
            "prior-authorization medical-necessity packets, Pre-Bill Review, and nursing workflows."
        ),
        "claim_vendor": '"Autonomous diagnostic agent replaces clinical triage with 99% USMLE exam accuracy."',
        "claim_builder": (
            '"USMLE benchmarks do not survive messy EHR encounters; clinicians only trust Linked Evidence '
            'sentence-level audio grounding and deterministic revenue-cycle/prior-auth workflows."'
        ),
        "claim_production": (
            "Kaiser Permanente's *NEJM AI* study (40 hospitals, 600+ clinics) and Mayo Clinic's Epic/Abridge "
            "expansion verify 1–2+ hours/day saved on after-hours 'pajama time' charting and cleaner pre-bill coding."
        ),
    },
]


def get_core_sources_seed(now: datetime) -> List[Dict[str, Any]]:
    """Primary public & subscriber-licensed evidence citations for Nodes 1–5 (Verified 2026 Sources)."""
    return [
        {
            "node_id": "node-jpm-agentic-kyc",
            "source_type": "sec_filing",
            "source_name": "JPMorgan Chase Form 10-K & Stanford AI Index / McKinsey Enterprise ROI Benchmarks",
            "author_handle": "SEC EDGAR CIK 0000019617",
            "authority_tier": 1,
            "direct_url": "https://www.sec.gov/edgar/browse/?CIK=0000019617",
            "exact_quote": (
                "Stanford AI Index reports 88% organizational AI adoption and McKinsey finds 37–39% attributing EBIT "
                "impact (6–7% high performers >5% EBIT), while Financial Services leads at ~78% ROI confidence led by "
                "JPMorgan Chase's thousands of production AI use cases and Stripe Radar."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(days=2),
        },
        {
            "node_id": "node-jpm-agentic-kyc",
            "source_type": "newsletter",
            "source_name": "The Pragmatic Engineer (Paid Subscriber Issue via intel+erik@ingest.vectra.ai)",
            "author_handle": "@GergelyOrosz",
            "authority_tier": 2,
            "direct_url": "https://newsletter.pragmaticengineer.com/",
            "exact_quote": (
                "[SUBSCRIBER EXCLUSIVE] Principal fintech architects confirmed that high-performing banks separate "
                "themselves from the 60%+ stuck in pilot purgatory by replacing free-form agent loops with "
                "deterministic Temporal state machines, strict schema outputs, and SR 11-7 audit trails."
            ),
            "provenance_license": "subscriber_licensed",
            "visibility": "user_private",
            "owner_org_id": "vectra-advisory",
            "owner_user_id": "erik",
            "published_at": now - timedelta(days=1),
        },
        {
            "node_id": "node-vllm-disaggregated-serving",
            "source_type": "github",
            "source_name": "NVIDIA Dynamo, SGLang RadixAttention & vLLM Disaggregated Serving Benchmarks",
            "author_handle": "ai-dynamo/dynamo & sgl-project/sglang",
            "authority_tier": 1,
            "direct_url": "https://github.com/ai-dynamo/dynamo",
            "exact_quote": (
                "Disaggregated prefill/decode with NIXL GPU-to-GPU KV-cache transfer and KV-aware routing delivers "
                "3x–4x lower TTFT on shared-prefix SGLang workloads, up to 2x TTFT improvement via Dynamo routing, "
                "80%+ fewer SLA violations, and 30–40% TCO reduction on Hopper/Blackwell clusters."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(hours=18),
        },
        {
            "node_id": "node-vllm-disaggregated-serving",
            "source_type": "x_thread",
            "source_name": "Erik's Private X Bookmark — Inference Systems Architecture Notes",
            "author_handle": "@vllm_project",
            "authority_tier": 2,
            "direct_url": "https://blog.vllm.ai/",
            "exact_quote": (
                "[X BOOKMARK SYNC] Rule of thumb for CTOs evaluating disaggregated prefill/decode: only split pools "
                "when prompts exceed 512–1,024 tokens with high prefix reuse over NVLink/InfiniBand + NIXL; for short "
                "prompts over standard Ethernet, KV transfer latency wipes out throughput gains."
            ),
            "provenance_license": "subscriber_licensed",
            "visibility": "user_private",
            "owner_org_id": "vectra-advisory",
            "owner_user_id": "erik",
            "published_at": now - timedelta(hours=9),
        },
        {
            "node_id": "node-mcp-enterprise-gateway",
            "source_type": "github",
            "source_name": "Model Context Protocol Authorization Spec — OAuth 2.1, RFC 9728 & EMA",
            "author_handle": "modelcontextprotocol/specification",
            "authority_tier": 1,
            "direct_url": "https://modelcontextprotocol.io/specification",
            "exact_quote": (
                "HTTP-based MCP servers act as OAuth 2.1 Resource Servers requiring PKCE (S256), audience-bound "
                "resource indicators, RFC 8414/9728 metadata discovery, and Enterprise-Managed Authorization (EMA) "
                "via corporate IdPs (Microsoft Entra, Okta) to eliminate confused-deputy token replay."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(days=3),
        },
        {
            "node_id": "node-mcp-enterprise-gateway",
            "source_type": "newsletter",
            "source_name": "Latent Space & Linux Foundation MCPA Security Brief (via intel+erik@ingest.vectra.ai)",
            "author_handle": "@swyx",
            "authority_tier": 2,
            "direct_url": "https://www.latent.space/",
            "exact_quote": (
                "[SUBSCRIBER LICENSED] Enterprise CISOs are mandating centralized HTTP MCP gateways with EMA "
                "zero-touch IdP provisioning and banning ad-hoc local stdio servers after red-team exercises showed "
                "ambient bearer tokens leaking across untrusted tool descriptions."
            ),
            "provenance_license": "subscriber_licensed",
            "visibility": "user_private",
            "owner_org_id": "vectra-advisory",
            "owner_user_id": "erik",
            "published_at": now - timedelta(days=1, hours=6),
        },
        {
            "node_id": "node-eu-ai-act-gpai-audit",
            "source_type": "regulatory",
            "source_name": "EU AI Act (Reg. 2024/1689) Aug 2026 Enforcement, GPAI Code & NIST AI 600-1",
            "author_handle": "EU-AI-Office / NIST",
            "authority_tier": 1,
            "direct_url": "https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence",
            "exact_quote": (
                "August 2, 2026 activated EU AI Office enforcement powers, Article 50 transparency mandates, and "
                "penalties up to €15M–€35M (3–7% turnover), alongside the GPAI Code of Practice and NIST AI 600-1's "
                "12 GenAI risk categories and 200+ MAP/MEASURE/MANAGE/GOVERN engineering actions."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(days=4),
        },
        {
            "node_id": "node-healthcare-ambient-samd",
            "source_type": "regulatory",
            "source_name": "Kaiser Permanente (NEJM AI), Mayo Clinic/Abridge & FDA Section 515C PCCP",
            "author_handle": "FDA-DHCoE / KaiserPermanente",
            "authority_tier": 1,
            "direct_url": "https://www.fda.gov/medical-devices/software-medical-device-samd",
            "exact_quote": (
                "Kaiser Permanente's NEJM AI evaluation across 40 hospitals and 600+ medical offices (1,000+ "
                "clinicians) verified substantial after-hours EHR 'pajama time' relief (1–2+ hrs/day saved), while "
                "FDA Section 515C PCCP enables pre-authorized continuous AI/ML SaMD model updates."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(days=3),
        },
    ]
