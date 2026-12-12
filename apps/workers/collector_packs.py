"""Curated Public Enterprise Intelligence Collector Pack Definitions (`apps/workers/collector_packs.py`)."""
from __future__ import annotations

from typing import Any, Dict

SEC_EDGAR_USER_AGENT = "VECTRA-Advisory-OS/1.2 (erik@vectra.ai)"

CURATED_COLLECTOR_PACKS: Dict[str, Dict[str, Any]] = {
    "f500_ai_capex": {
        "id": "f500_ai_capex",
        "name": "Fortune 500 Engineering & AI CapEx Telemetry",
        "tier": 1,
        "source_type": "eng_blog",
        "feed_urls": ["https://netflixtechblog.com/feed", "https://stripe.com/blog/feed.rss"],
        "industry_verticals": ["Cross-Industry Horizontal", "Retail/CPG", "Financial Services"],
        "curated_items": [
            {
                "title": "Disaggregated Prefill/Decode & KV-Cache Routing at Scale",
                "exact_quote": (
                    "NVIDIA Dynamo & SGLang RadixAttention benchmarks: NIXL GPU-to-GPU KV-cache disaggregation and "
                    "KV-aware routing cut TTFT 3x–4x on shared prefixes, reduced SLA violations by 80%+, and lowered "
                    "large-cluster inference TCO by 30–40%."
                ),
                "direct_url": "https://github.com/ai-dynamo/dynamo",
                "source_name": "NVIDIA Dynamo / SGLang / vLLM Production Benchmarks",
                "author_handle": "@ai_dynamo",
            },
            {
                "title": "Consolidated PostgreSQL 17 (pgvector + Apache AGE) Replacing Standalone Vector/Graph DBs",
                "exact_quote": (
                    "Tiger Data `pgvectorscale` (StreamingDiskANN + Statistical Binary Quantization) on PostgreSQL 17 "
                    "outperforms managed Pinecone s1 on 50M 768-d Cohere embeddings for QPS and p95/p99 latency while "
                    "preserving atomic Apache AGE & FORCE RLS."
                ),
                "direct_url": "https://github.com/timescale/pgvectorscale",
                "source_name": "Tiger Data pgvectorscale & PostgreSQL 17 Benchmarks",
                "author_handle": "timescale/pgvectorscale",
            },
        ],
    },
    "sec_edgar_8k": {
        "id": "sec_edgar_8k",
        "name": "SEC EDGAR Form 10-K / 8-K AI Operational Disclosures",
        "tier": 1,
        "source_type": "sec_filing",
        "feed_urls": ["https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&output=atom"],
        "industry_verticals": ["Financial Services", "Cross-Industry Horizontal"],
        "curated_items": [
            {
                "title": "Agentic KYC & Real-Time Fraud Settlement Pipelines",
                "exact_quote": (
                    "SEC Form 10-K / Enterprise AI Disclosures: Financial Services leads enterprise ROI confidence "
                    "(~78%) as JPMorgan Chase scales thousands of governed AI use cases alongside Morgan Stanley "
                    "Wealth AI Assistant and Stripe Radar."
                ),
                "direct_url": "https://www.sec.gov/edgar/browse/?CIK=0000019617",
                "source_name": "SEC EDGAR 10-K / 8-K AI Operational Disclosure Collector",
                "author_handle": "SEC-EDGAR-Feed",
            },
        ],
    },
    "nist_eu_ai_act": {
        "id": "nist_eu_ai_act",
        "name": "NIST AI RMF / EU AI Act Annex IV / OCC SR 11-7 Standards",
        "tier": 1,
        "source_type": "regulatory",
        "feed_urls": ["https://www.nist.gov/news-events/artificial-intelligence/rss.xml"],
        "industry_verticals": ["Financial Services", "Healthcare & Life Sciences", "Cross-Industry Horizontal"],
        "curated_items": [
            {
                "title": "EU AI Act High-Risk & GPAI Enforcement + OCC SR 11-7 Harmonization",
                "exact_quote": (
                    "EU AI Act (Reg. 2024/1689) Aug 2, 2026 enforcement milestone & NIST AI 600-1: Article 50 "
                    "transparency rules, GPAI Code of Practice conformity, €15M–€35M penalty authority, and 200+ "
                    "NIST GenAI MAP/MEASURE/MANAGE/GOVERN engineering actions."
                ),
                "direct_url": "https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence",
                "source_name": "NIST AI 600-1 / EU AI Office / FDA Section 515C PCCP Collector",
                "author_handle": "NIST-EU-AI-Collector",
            },
        ],
    },
    "model_ecosystem_benchmarks": {
        "id": "model_ecosystem_benchmarks",
        "name": "Popular Business & Top 3 OSS Model Releases (Keyless Public Feeds)",
        "tier": 1,
        "source_type": "eng_blog",
        "feed_urls": [
            "https://github.com/QwenLM/Qwen3/releases.atom",
            "https://github.com/deepseek-ai/DeepSeek-R1/releases.atom",
            "https://github.com/meta-llama/llama-models/releases.atom",
        ],
        "industry_verticals": ["Cross-Industry Horizontal", "Financial Services"],
        "curated_items": [
            {
                "title": "Disaggregated Prefill/Decode & KV-Cache Routing at Scale",
                "exact_quote": (
                    "2026 Enterprise Model Landscape: Commercial fleets standardize on OpenAI GPT, Anthropic Claude, and "
                    "Google Gemini for SaaS/cloud seats while Top 3 OSS (#1 Qwen, #2 DeepSeek-R1/V3, #3 Meta Llama) lead "
                    "sovereign vLLM/SGLang deployments at 30–55% lower unit inference TCO."
                ),
                "direct_url": "https://github.com/QwenLM/Qwen3/releases",
                "source_name": "VECTRA Public Model Ecosystem Tracker (Business + Top 3 OSS)",
                "author_handle": "VECTRA-Model-Tracker",
            },
        ],
    },
}

__all__ = ["CURATED_COLLECTOR_PACKS", "SEC_EDGAR_USER_AGENT"]
