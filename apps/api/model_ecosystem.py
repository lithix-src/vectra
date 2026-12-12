"""Model Ecosystem Context Registry — Popular Business Models & Top 3 OSS Models (`apps/api/model_ecosystem.py`).

Provides a curated, tenant-configurable, keyless-refreshable catalog of:
- Most Popular Enterprise/Business Models (OpenAI GPT, Anthropic Claude, Google Gemini)
- Top 3 Open-Source (OSS) Models (#1 Qwen, #2 DeepSeek, #3 Meta Llama)

Used strictly as an *advisory contextualization lens* across Knowledge Library filtering,
Subgraph Co-Pilot synthesis, Saved Reports, `.pptx`/`.md` exports, and Boardroom Mode.
VECTRA's own runtime inference stays 100% sovereign local OSS (`VECTRA_BLOCK_COMMERCIAL_LLMS=true`).
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Tuple

import httpx
from pydantic import BaseModel, Field
from state_store import get_state_store
from vectra_db import TenantContext

ModelCategoryLiteral = Literal["business", "oss_top3"]
_ECOSYSTEM_NAMESPACE_PREFIX = "model_ecosystem"


class ModelEcosystemProfile(BaseModel):
    id: str
    name: str
    vendor: str
    category: ModelCategoryLiteral
    rank: int = Field(default=1, ge=1, le=10)
    license: str
    deployment_footprint: str
    enterprise_strengths: str
    governance_tradeoffs: str
    cost_profile: str
    keywords: List[str] = Field(default_factory=list)
    release_feed_url: str = ""
    latest_signal: str = ""
    updated_at: str = "2026-12-01T00:00:00+00:00"


class ModelEcosystemUpdateRequest(BaseModel):
    models: List[ModelEcosystemProfile]


class ModelEcosystemRefreshRequest(BaseModel):
    allow_live_http: bool = False


MODEL_CONTEXT_PRESETS: List[Dict[str, str]] = [
    {"id": "all", "label": "All Models", "description": "Unfiltered enterprise AI knowledge scope"},
    {
        "id": "business_popular",
        "label": "Popular Business",
        "description": "Most widely deployed commercial enterprise models (GPT, Claude, Gemini)",
    },
    {
        "id": "oss_top3",
        "label": "Top 3 OSS",
        "description": "Leading self-hostable open-weight models (#1 Qwen, #2 DeepSeek, #3 Llama)",
    },
]

DEFAULT_MODEL_ECOSYSTEM: List[Dict[str, Any]] = [
    {
        "id": "openai-gpt",
        "name": "OpenAI GPT (GPT-4.1 / GPT-5)",
        "vendor": "OpenAI / Azure OpenAI",
        "category": "business",
        "rank": 1,
        "license": "Commercial API",
        "deployment_footprint": "Azure OpenAI, Microsoft 365 Copilot & Fortune 500 SaaS ecosystems",
        "enterprise_strengths": "Broad enterprise procurement coverage, structured tool calling, and mature Azure VNet compliance wrappers.",
        "governance_tradeoffs": "Closed weights, commercial API egress reviews under EU AI Act/SR 11-7, and per-token spend scaling on long-context agents.",
        "cost_profile": "Premium per-token API pricing; mini/nano tiers reduce L1 routing cost",
        "keywords": ["openai", "gpt", "azure", "microsoft", "kyc", "compliance", "mcp", "enterprise", "copilot"],
        "release_feed_url": "https://openai.com/news/rss.xml",
        "latest_signal": "Dominant enterprise seat footprint via Azure OpenAI & Microsoft 365; teams pair GPT front-ends with deterministic Temporal guardrails.",
        "updated_at": "2026-12-01T00:00:00+00:00",
    },
    {
        "id": "anthropic-claude",
        "name": "Anthropic Claude (Sonnet 4 / Opus 4)",
        "vendor": "Anthropic / AWS Bedrock / Vertex AI",
        "category": "business",
        "rank": 2,
        "license": "Commercial API",
        "deployment_footprint": "AWS Bedrock, Google Vertex AI & enterprise engineering/legal teams",
        "enterprise_strengths": "High-precision agentic coding, MCP tool orchestration, and long-document legal/financial contract verification.",
        "governance_tradeoffs": "Commercial API rate limits and strict vendor-risk review for regulated subscriber/PII workflows.",
        "cost_profile": "Mid-to-high token cost; prompt caching lowers repeated system/RAG prefix spend",
        "keywords": ["claude", "anthropic", "mcp", "bedrock", "coding", "legal", "audit", "agentic", "citation"],
        "release_feed_url": "https://www.anthropic.com/news/rss.xml",
        "latest_signal": "Standardized across enterprise coding and MCP agentic workflows via AWS Bedrock & Vertex AI with prompt-cache cost controls.",
        "updated_at": "2026-12-01T00:00:00+00:00",
    },
    {
        "id": "google-gemini",
        "name": "Google Gemini (2.5 Pro / Flash)",
        "vendor": "Google Cloud Vertex AI",
        "category": "business",
        "rank": 3,
        "license": "Commercial API",
        "deployment_footprint": "Google Cloud Vertex AI, BigQuery & Google Workspace enterprise fleets",
        "enterprise_strengths": "Native 1M+ multimodal long-context ingestion, grounded search integration, and cost-efficient Flash tier.",
        "governance_tradeoffs": "Commercial cloud residency governance and multi-cloud portability planning for regulated workloads.",
        "cost_profile": "Competitive blended cost via Flash tier and context caching on large document corpora",
        "keywords": ["gemini", "google", "vertex", "multimodal", "context", "rag", "healthcare", "search", "cloud"],
        "release_feed_url": "https://blog.google/technology/ai/rss/",
        "latest_signal": "Adopted for 1M+ token document/video synthesis and high-throughput Vertex AI Flash pipelines with explicit data residency controls.",
        "updated_at": "2026-12-01T00:00:00+00:00",
    },
    {
        "id": "oss-qwen",
        "name": "Qwen (Qwen3 / Qwen2.5)",
        "vendor": "Alibaba Qwen Team",
        "category": "oss_top3",
        "rank": 1,
        "license": "Apache 2.0",
        "deployment_footprint": "Self-hosted vLLM, SGLang, Ollama & sovereign enterprise VPC clusters",
        "enterprise_strengths": "#1 OSS leader for structured JSON/tool-calling, coding accuracy, multilingual breadth, and dense/MoE size flexibility (7B–235B).",
        "governance_tradeoffs": "Permissive Apache 2.0 weights enable 100% air-gapped sovereign hosting; requires internal red-teaming & provenance controls.",
        "cost_profile": "30–55% lower unit TCO than frontier commercial APIs on utilized GPU/vLLM clusters",
        "keywords": ["qwen", "oss", "open-weight", "vllm", "sglang", "ollama", "kv-cache", "sovereign", "local", "postgres"],
        "release_feed_url": "https://github.com/QwenLM/Qwen3/releases.atom",
        "latest_signal": "Leading Apache 2.0 open-weight family for local RAG, grammar-constrained JSON output, and sovereign enterprise VPC deployments.",
        "updated_at": "2026-12-01T00:00:00+00:00",
    },
    {
        "id": "oss-deepseek",
        "name": "DeepSeek (DeepSeek-R1 / V3)",
        "vendor": "DeepSeek AI",
        "category": "oss_top3",
        "rank": 2,
        "license": "MIT",
        "deployment_footprint": "Self-hosted disaggregated vLLM / SGLang / NVIDIA Dynamo GPU clusters",
        "enterprise_strengths": "#2 OSS frontier reasoning and MoE efficiency (Multi-Head Latent Attention KV-cache compression) at dramatically lower serving cost.",
        "governance_tradeoffs": "Must self-host weights locally/VPC (never commercial external API) to satisfy EU AI Act, SR 11-7, and sovereign data residency.",
        "cost_profile": "Industry-leading MoE active-parameter efficiency on disaggregated prefill/decode clusters",
        "keywords": ["deepseek", "reasoning", "moe", "kv-cache", "vllm", "sglang", "dynamo", "tco", "latency", "oss"],
        "release_feed_url": "https://github.com/deepseek-ai/DeepSeek-R1/releases.atom",
        "latest_signal": "MIT-licensed R1/V3 weights drive disaggregated prefill/decode adoption and 3x–4x TTFT optimization on sovereign enterprise clusters.",
        "updated_at": "2026-12-01T00:00:00+00:00",
    },
    {
        "id": "oss-llama",
        "name": "Meta Llama (Llama 4 / Llama 3.3)",
        "vendor": "Meta AI",
        "category": "oss_top3",
        "rank": 3,
        "license": "Llama Community License",
        "deployment_footprint": "On-prem vLLM, NVIDIA NIM, Ollama, AWS Bedrock & Azure AI Foundry",
        "enterprise_strengths": "#3 OSS with widest enterprise vendor certification, fine-tuning tooling, and regulated-sector procurement familiarity.",
        "governance_tradeoffs": "Community license terms apply above 700M MAU; widely accepted by bank/healthcare infosec boards for air-gapped hosting.",
        "cost_profile": "Predictable quantized 8B–70B & MoE hosting cost across commodity enterprise GPUs",
        "keywords": ["llama", "meta", "nim", "vllm", "ollama", "on-prem", "financial", "healthcare", "governance", "oss"],
        "release_feed_url": "https://github.com/meta-llama/llama-models/releases.atom",
        "latest_signal": "Baseline enterprise open-weight standard across regulated financial and healthcare VPCs with broad vLLM/NIM optimization.",
        "updated_at": "2026-12-01T00:00:00+00:00",
    },
]


def _ecosystem_namespace(ctx: TenantContext) -> str:
    return f"{_ECOSYSTEM_NAMESPACE_PREFIX}:{ctx.org_id}:{ctx.user_id}"


def get_model_ecosystem(ctx: TenantContext) -> List[ModelEcosystemProfile]:
    """Return tenant-configured model profiles, falling back cleanly to curated defaults."""
    saved = get_state_store().get_list(_ecosystem_namespace(ctx))
    raw_items = saved if saved else DEFAULT_MODEL_ECOSYSTEM
    profiles: List[ModelEcosystemProfile] = []
    for item in raw_items:
        if isinstance(item, dict):
            try:
                profiles.append(ModelEcosystemProfile(**item))
            except Exception:
                continue
    if not profiles:
        profiles = [ModelEcosystemProfile(**item) for item in DEFAULT_MODEL_ECOSYSTEM]
    return sorted(profiles, key=lambda m: (0 if m.category == "business" else 1, m.rank, m.name))


def save_model_ecosystem(ctx: TenantContext, models: List[ModelEcosystemProfile]) -> List[ModelEcosystemProfile]:
    """Persist customized Business + Top 3 OSS profiles for the active tenant."""
    if not models:
        get_state_store().set_namespace(_ecosystem_namespace(ctx), [])
        return get_model_ecosystem(ctx)
    serialized = [m.model_dump() for m in models]
    get_state_store().set_namespace(_ecosystem_namespace(ctx), serialized)
    return get_model_ecosystem(ctx)


def resolve_model_context_profiles(
    model_context: List[str] | str | None,
    catalog: List[ModelEcosystemProfile],
) -> Tuple[List[ModelEcosystemProfile], List[str], str]:
    """Expand preset tags (`business_popular`, `oss_top3`) or model IDs into ordered active profiles."""
    if not model_context:
        return [], [], "All Models"
    raw_tokens = [model_context] if isinstance(model_context, str) else list(model_context)
    cleaned = [tok.strip().lower() for tok in raw_tokens if tok and tok.strip()]
    if not cleaned or "all" in cleaned:
        return [], [], "All Models"

    by_id = {m.id.lower(): m for m in catalog}
    selected: List[ModelEcosystemProfile] = []
    seen: set[str] = set()

    def _add(prof: ModelEcosystemProfile) -> None:
        if prof.id not in seen:
            seen.add(prof.id)
            selected.append(prof)

    for tok in cleaned:
        if tok in {"business_popular", "business", "commercial"}:
            for prof in catalog:
                if prof.category == "business":
                    _add(prof)
        elif tok in {"oss_top3", "oss", "open_source"}:
            for prof in catalog:
                if prof.category == "oss_top3":
                    _add(prof)
        elif tok in by_id:
            _add(by_id[tok])

    if not selected:
        return [], [], "All Models"

    biz_ids = {m.id for m in catalog if m.category == "business"}
    oss_ids = {m.id for m in catalog if m.category == "oss_top3"}
    sel_ids = {m.id for m in selected}
    if sel_ids == biz_ids:
        label = "Popular Business Models (GPT, Claude, Gemini)"
    elif sel_ids == oss_ids:
        label = "Top 3 OSS Models (#1 Qwen, #2 DeepSeek, #3 Llama)"
    elif sel_ids == (biz_ids | oss_ids):
        label = "Popular Business + Top 3 OSS Models"
    else:
        label = ", ".join(m.name.split(" (")[0] for m in selected[:4])
    return selected, [m.id for m in selected], label


def format_model_context_guidance(profiles: List[ModelEcosystemProfile]) -> str:
    """Build structured model-ecosystem contextualization instructions for RAG prompts."""
    if not profiles:
        return ""
    lines = [
        "Contextualize architecture, TCO, latency, and governance recommendations specifically for these target models "
        "(treat commercial Business models strictly as enterprise comparison targets; runtime inference remains local OSS):"
    ]
    for prof in profiles:
        tier_tag = f"BUSINESS #{prof.rank}" if prof.category == "business" else f"TOP-3 OSS #{prof.rank}"
        lines.append(
            f"- [{tier_tag}] {prof.name} ({prof.license} | {prof.deployment_footprint}): "
            f"Strengths: {prof.enterprise_strengths} Tradeoffs: {prof.governance_tradeoffs} Cost: {prof.cost_profile}."
        )
    return "\n".join(lines)


async def refresh_model_ecosystem_feeds(
    ctx: TenantContext,
    *,
    allow_live_http: bool = False,
) -> Dict[str, Any]:
    """Refresh model release signals from keyless public RSS/Atom feeds with offline curated fallback."""
    from tasks import parse_rss_or_atom_xml

    catalog = get_model_ecosystem(ctx)
    now_iso = datetime.now(timezone.utc).isoformat()
    live_refreshed = 0
    updated_profiles: List[ModelEcosystemProfile] = []

    for prof in catalog:
        next_signal = prof.latest_signal
        if allow_live_http and prof.release_feed_url:
            try:
                async with httpx.AsyncClient(
                    timeout=httpx.Timeout(4.0, connect=2.0),
                    headers={"User-Agent": "VECTRA-Advisory-OS/1.2 (public-model-feed)"},
                    follow_redirects=True,
                ) as client:
                    resp = await client.get(prof.release_feed_url)
                    if resp.status_code == 200 and resp.text.strip():
                        parsed = parse_rss_or_atom_xml(resp.text, max_items=1)
                        if parsed:
                            headline = parsed[0].get("title", "").strip()
                            if headline:
                                next_signal = f"Latest public feed: {headline[:180]}"
                                live_refreshed += 1
            except Exception:
                pass
        updated_profiles.append(prof.model_copy(update={"latest_signal": next_signal, "updated_at": now_iso}))

    persisted = save_model_ecosystem(ctx, updated_profiles)
    return {
        "execution_mode": "live_public_feed" if live_refreshed > 0 else "curated_verified_fallback",
        "live_feeds_refreshed": live_refreshed,
        "total_models": len(persisted),
        "updated_at": now_iso,
        "models": [m.model_dump() for m in persisted],
    }


__all__ = [
    "DEFAULT_MODEL_ECOSYSTEM",
    "MODEL_CONTEXT_PRESETS",
    "ModelCategoryLiteral",
    "ModelEcosystemProfile",
    "ModelEcosystemRefreshRequest",
    "ModelEcosystemUpdateRequest",
    "format_model_context_guidance",
    "get_model_ecosystem",
    "refresh_model_ecosystem_feeds",
    "resolve_model_context_profiles",
    "save_model_ecosystem",
]
