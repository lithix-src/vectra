"""Vertical Domain, Hybrid GraphRAG & RLS Verification Seed Fixtures (Nodes 6–10 — Verified 2026 AI Data)."""
from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, Dict, List

VERTICAL_NODES_SEED: List[Dict[str, Any]] = [
    {
        "id": "node-siemens-industrial-copilot",
        "slug": "siemens-foxconn-plc-predictive-digital-twin",
        "title": "Industrial PLC Code Verification & Supply-Chain Exception Agents",
        "industry_verticals": ["Manufacturing & Supply Chain"],
        "maturity_stage": "production_scale",
        "base_signal_score": 82.0,
        "consultant_weight": 1.25,
        "adoption_velocity": 79.0,
        "verified_roi_score": 85.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "Siemens, Schaeffler, and NVIDIA have moved industrial generative AI into active factory rollouts "
            "(including Erlangen and Schaeffler plants): pairing TIA Portal Industrial Copilot with NVIDIA "
            "Blackwell/RTX edge IPCs delivers up to 25x faster shop-floor AI inference, 20% higher throughput, "
            "20% production-planning cost savings, and ~30% reactive maintenance time reduction."
        ),
        "summary_technical": (
            "Generates Structured Control Language (SCL) PLC code and HMI configs via TIA Portal Openness APIs, "
            "gated by deterministic validation compilers and Siemens Xcelerator / NVIDIA Omniverse digital twins "
            "plus NVIDIA Cosmos Data Factory (40% faster inspection setup) before touching physical controllers."
        ),
        "summary_contrarian": (
            "Zero-tolerance factory safety interlocks prohibit non-deterministic cloud LLMs from writing directly "
            "to physical PLCs; every generated SCL block must pass human-in-the-loop deterministic verification "
            "and digital-twin simulation on air-gapped OT networks."
        ),
        "claim_vendor": '"Zero-shot cloud LLM autonomously controls factory robotics and optimizes global logistics."',
        "claim_builder": (
            '"OT security blocks direct cloud-to-PLC actuation; deterministic TIA Portal validation layers and '
            'NVIDIA Omniverse digital-twin verification are non-negotiable before flashing controllers."'
        ),
        "claim_production": (
            "Siemens & NVIDIA reference deployments report up to 25x edge AI inference acceleration, 20% throughput "
            "and planning cost gains, ~30% reactive maintenance time saved, and 40% faster inspection setup."
        ),
    },
    {
        "id": "node-walmart-retail-supply-mesh",
        "slug": "walmart-retail-agentic-merchandising-replenishment",
        "title": "Autonomous Inventory Allocation & Catalog Normalization at Retail Scale",
        "industry_verticals": ["Retail/CPG", "Manufacturing & Supply Chain"],
        "maturity_stage": "production_scale",
        "base_signal_score": 80.0,
        "consultant_weight": 1.2,
        "adoption_velocity": 83.0,
        "verified_roi_score": 87.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "Walmart demonstrated one of retail's clearest verified GenAI ROI benchmarks by deploying proprietary "
            "(*Wallaby*) and multi-LLM pipelines to create or enrich over 850 million pieces of catalog product "
            "data—work executives confirmed would have required ~100x the current headcount manually."
        ),
        "summary_technical": (
            "Combines retail-tuned LLMs (*Wallaby*) and multimodal attribute extraction to cleanse SKU taxonomy "
            "at 850M+ item scale, feeding directly into search-intent matching, store-associate mobile replenishment "
            "apps, and automated backroom inventory tracking."
        ),
        "summary_contrarian": (
            "Consumer-facing shopping chat widgets deliver weak conversion lift and high prompt-injection brand "
            "exposure, whereas back-office catalog normalization, search-intent enrichment, and store-operations "
            "allocation drive immediate operating leverage."
        ),
        "claim_vendor": '"Conversational AI shopping concierges replace search bars and double e-commerce conversion."',
        "claim_builder": (
            '"Shoppers abandon slow chat overlays; durable retail ROI lives in 850M-scale SKU attribute enrichment, '
            'clean catalog ontology, and associate inventory-allocation workflows."'
        ),
        "claim_production": (
            "Walmart corporate disclosures confirm 850M+ product catalog data elements created or improved via GenAI "
            "(*Wallaby* + partner LLMs) at ~100x manual headcount productivity."
        ),
    },
    {
        "id": "node-harvey-legal-redlining",
        "slug": "harvey-legal-citation-verified-m-and-a-diligence",
        "title": "Citation-Locked M&A Due Diligence & Playbook-Grounded Contract Redlining",
        "industry_verticals": ["Legal/Professional Services", "Financial Services"],
        "maturity_stage": "production_scale",
        "base_signal_score": 88.0,
        "consultant_weight": 1.35,
        "adoption_velocity": 93.0,
        "verified_roi_score": 89.0,
        "visibility": "global",
        "owner_org_id": "global",
        "owner_user_id": "system",
        "summary_executive": (
            "Enterprise legal AI hit breakout scale in 2026: Harvey surpassed $400M ARR (up from $190M entering "
            "2026) at a $15.5B valuation, adopted by 80% of the Am Law 100 and 3,000+ organizations (5 of Fortune "
            "10, 500+ in-house teams) running 25,000+ custom legal AI agents alongside A&O Shearman and PwC."
        ),
        "summary_technical": (
            "Pairs multi-step agentic workflows (antitrust filing analysis, fund formation, loan & M&A data-room "
            "review co-developed with A&O Shearman) with clause-level indexing, cross-reference traversal, and "
            "mandatory byte-offset citation grounding against firm-approved playbooks."
        ),
        "summary_contrarian": (
            "Naive 512-token RAG chunks sever defined terms separated across schedules and amendments, creating "
            "severe malpractice liability; only playbook-grounded clause graphs with mandatory partner citation "
            "verification survive Am Law 100 risk committees."
        ),
        "claim_vendor": '"Drop a 5,000-file M&A data room into a long-context window for instant legal sign-off."',
        "claim_builder": (
            '"Raw long-context recall misses subtle cross-referenced covenants across amendments; agentic legal '
            'workflows require structured clause graphs and strict byte-offset citation checks."'
        ),
        "claim_production": (
            "Harvey reached >$400M ARR ($15.5B valuation, Sept 2026) across 80% of the Am Law 100, 3,000+ orgs, "
            "and 25,000+ custom legal agents, co-developing agentic M&A/antitrust workflows with A&O Shearman."
        ),
    },
    {
        "id": "node-graphrag-pgvector-age",
        "slug": "hybrid-graphrag-pgvector-apache-age-consolidation",
        "title": "Consolidated PostgreSQL 17 (pgvector + Apache AGE) Replacing Standalone Vector/Graph DBs",
        "industry_verticals": ["Cross-Industry Horizontal", "Financial Services", "Healthcare & Life Sciences"],
        "maturity_stage": "production_scale",
        "base_signal_score": 87.0,
        "consultant_weight": 1.7,
        "adoption_velocity": 89.0,
        "verified_roi_score": 92.0,
        "visibility": "org_private",
        "owner_org_id": "vectra-advisory",
        "owner_user_id": "erik",
        "summary_executive": (
            "[VECTRA Advisory Thesis] Enterprise teams are consolidating standalone vector and graph databases onto "
            "PostgreSQL 17 with `pgvector` + `pgvectorscale` (Tiger Data StreamingDiskANN & SBQ) and Apache AGE—"
            "eliminating cross-store ACL drift with native FORCE RLS while cutting data-tier TCO dramatically."
        ),
        "summary_technical": (
            "Combines Rust-based `pgvectorscale` StreamingDiskANN (NVMe-backed graph + Statistical Binary "
            "Quantization & label-filtered search) with Apache AGE openCypher multi-hop traversals inside a single "
            "ACID Postgres 17 transaction enforced by native Row-Level Security (`global`/`org_private`/`user_private`)."
        ),
        "summary_contrarian": (
            "Dedicated vector DBs still matter at extreme billion-vector scale or where single-core index builds "
            "bottleneck (prompting emerging extensions like `vectorchord` / `pg_vectorsearch`), but for 90%+ of "
            "enterprises (<100M vectors), broken cross-store RBAC sync is the real production failure mode."
        ),
        "claim_vendor": '"You need a dedicated managed vector database and a separate graph cluster for enterprise RAG."',
        "claim_builder": (
            '"Keeping RBAC/RLS permissions synchronized across Postgres, Pinecone, and Neo4j is fragile; '
            'PostgreSQL 17 with pgvectorscale DiskANN + Apache AGE keeps relational, vector, and graph ACLs atomic."'
        ),
        "claim_production": (
            "50M-vector (768-d Cohere) benchmarks show PostgreSQL 17 + `pgvector` + `pgvectorscale` (StreamingDiskANN) "
            "outperforming managed Pinecone s1 on QPS and p95/p99 latency at a fraction of cloud cost with native RLS."
        ),
    },
    {
        "id": "node-foreign-tenant-secret",
        "slug": "foreign-tenant-classified-alpha",
        "title": "[RESTRICTED] Competitor Tenant Private Deal Room Node",
        "industry_verticals": ["Financial Services"],
        "maturity_stage": "research",
        "base_signal_score": 99.0,
        "consultant_weight": 2.0,
        "adoption_velocity": 50.0,
        "verified_roi_score": 50.0,
        "visibility": "user_private",
        "owner_org_id": "other-org",
        "owner_user_id": "other_consultant",
        "summary_executive": "This record belongs to another tenant and MUST be filtered out by RLS for Erik.",
        "summary_technical": "Foreign tenant technical note.",
        "summary_contrarian": "Foreign tenant contrarian note.",
        "claim_vendor": "N/A",
        "claim_builder": "N/A",
        "claim_production": "N/A",
    },
]


def get_vertical_sources_seed(now: datetime) -> List[Dict[str, Any]]:
    """Primary public, subscriber-licensed, and foreign-tenant RLS test sources for Nodes 6–10."""
    return [
        {
            "node_id": "node-siemens-industrial-copilot",
            "source_type": "eng_blog",
            "source_name": "Siemens AG, Schaeffler & NVIDIA Industrial Copilot Production Report",
            "author_handle": "@SiemensIndustry / @NVIDIA",
            "authority_tier": 1,
            "direct_url": "https://press.siemens.com/global/en",
            "exact_quote": (
                "Siemens Industrial Copilot (TIA Portal Openness + deterministic validation) paired with NVIDIA "
                "Blackwell/RTX edge IPCs and Factory Operations Blueprints delivers up to 25x faster shop-floor "
                "AI inference, 20% throughput and planning cost gains, ~30% reactive maintenance time saved, and "
                "40% faster inspection setup via NVIDIA Cosmos Data Factory."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(days=5),
        },
        {
            "node_id": "node-walmart-retail-supply-mesh",
            "source_type": "sec_filing",
            "source_name": "Walmart Inc. Form 10-K & Global Tech Generative AI Catalog Disclosure",
            "author_handle": "SEC EDGAR CIK 0000104169",
            "authority_tier": 1,
            "direct_url": "https://www.sec.gov/edgar/browse/?CIK=0000104169",
            "exact_quote": (
                "Walmart deployed proprietary (*Wallaby*) and third-party LLMs to create or improve over 850 million "
                "pieces of product catalog data—work executives noted would have required roughly 100x the current "
                "headcount to complete manually in the same timeframe."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(days=4),
        },
        {
            "node_id": "node-walmart-retail-supply-mesh",
            "source_type": "newsletter",
            "source_name": "Stratechery Daily Update (Ben Thompson — Subscriber Copy via intel+erik@ingest.vectra.ai)",
            "author_handle": "@benthompson",
            "authority_tier": 2,
            "direct_url": "https://stratechery.com/",
            "exact_quote": (
                "[SUBSCRIBER LICENSED] Retail operating leverage from GenAI is showing up first in back-office "
                "catalog ontology normalization (850M+ SKU attributes) and associate inventory workflows rather "
                "than consumer chat overlays."
            ),
            "provenance_license": "subscriber_licensed",
            "visibility": "user_private",
            "owner_org_id": "vectra-advisory",
            "owner_user_id": "erik",
            "published_at": now - timedelta(days=2),
        },
        {
            "node_id": "node-harvey-legal-redlining",
            "source_type": "eng_blog",
            "source_name": "Harvey $15.5B / >$400M ARR Milestone & A&O Shearman Agentic Legal Workflows",
            "author_handle": "@HarveyAI / @AOShearman",
            "authority_tier": 1,
            "direct_url": "https://www.aoshearman.com/en/insights",
            "exact_quote": (
                "Harvey surpassed $400M ARR at a $15.5B valuation (Sept 2026), reaching 80% of the Am Law 100, "
                "3,000+ organizations (5 of Fortune 10, 500+ in-house teams), and 25,000+ custom legal AI agents, "
                "including co-developed A&O Shearman agentic antitrust, fund formation, and loan review workflows."
            ),
            "provenance_license": "public",
            "visibility": "global",
            "owner_org_id": "global",
            "owner_user_id": "system",
            "published_at": now - timedelta(days=2),
        },
        {
            "node_id": "node-graphrag-pgvector-age",
            "source_type": "github",
            "source_name": "Tiger Data `pgvectorscale` (StreamingDiskANN) + Apache AGE PostgreSQL 17 Benchmarks",
            "author_handle": "timescale/pgvectorscale",
            "authority_tier": 1,
            "direct_url": "https://github.com/timescale/pgvectorscale",
            "exact_quote": (
                "[SUBSCRIBER LICENSED] On 50M 768-d Cohere embeddings, PostgreSQL 17 with `pgvector` and Rust-based "
                "`pgvectorscale` (StreamingDiskANN + Statistical Binary Quantization) beats managed Pinecone s1 on "
                "QPS and p95/p99 latency at a fraction of cloud cost while keeping Apache AGE & FORCE RLS atomic."
            ),
            "provenance_license": "subscriber_licensed",
            "visibility": "user_private",
            "owner_org_id": "vectra-advisory",
            "owner_user_id": "erik",
            "published_at": now - timedelta(hours=14),
        },
        {
            "node_id": "node-jpm-agentic-kyc",
            "source_type": "newsletter",
            "source_name": "Foreign Tenant Private Note (Hidden by RLS)",
            "author_handle": "@other_consultant",
            "authority_tier": 3,
            "direct_url": "https://internal.other-org.example/secret",
            "exact_quote": "RESTRICTED FOREIGN TENANT QUOTE — MUST NOT APPEAR IN ERIK'S RLS VIEW.",
            "provenance_license": "subscriber_licensed",
            "visibility": "user_private",
            "owner_org_id": "other-org",
            "owner_user_id": "other_consultant",
            "published_at": now - timedelta(hours=5),
        },
    ]
