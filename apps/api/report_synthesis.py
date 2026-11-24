"""Prompt-Responsive Structured Report Synthesis Engine (`apps/api/report_synthesis.py`).

Classifies a user's report prompt into an enterprise reporting scheme, re-ranks
RLS-scoped canonical nodes & verified citations by prompt relevance, and builds
distinct, grounded executive answers, key findings, contrarian risks, and phased
90-day execution plans for every prompted report.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Literal, Tuple

from llm_runtime import CopilotLLMGeneration

ReportSchemeLiteral = Literal[
    "executive_brief",
    "claim_comparison",
    "governance_audit",
    "architecture_tco",
    "execution_roadmap",
    "custom",
]

_TOKEN_RE = re.compile(r"[a-z0-9]+")
_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "into", "across",
    "these", "those", "what", "how", "are", "our", "your", "build", "create",
    "draft", "report", "brief", "synthesize", "about", "using", "based",
}

_SCHEME_KEYWORDS: List[Tuple[ReportSchemeLiteral, Tuple[str, ...]]] = [
    ("claim_comparison", ("compare", "claim", "claims", "hype", "vendor", "reality", "vs", "versus", "skeptic")),
    ("governance_audit", ("eu ai act", "sr 11-7", "nist", "fda", "audit", "governance", "compliance", "risk", "oauth", "security", "regulat")),
    ("architecture_tco", ("latency", "p99", "kv", "vllm", "sglang", "dynamo", "gpu", "tco", "postgres", "pgvector", "age", "architecture", "stack", "infra", "serving")),
    ("execution_roadmap", ("90-day", "90 day", "roadmap", "plan", "milestone", "rollout", "execution", "quarter", "q1", "q2", "q3", "q4")),
]

SCHEME_LABELS: Dict[str, str] = {
    "executive_brief": "Executive Brief",
    "claim_comparison": "Claim vs. Reality",
    "governance_audit": "Governance & Risk",
    "architecture_tco": "Architecture & TCO",
    "execution_roadmap": "90-Day Roadmap",
    "custom": "Custom Report",
}


def detect_report_scheme(question: str, explicit_scheme: str | None = None) -> ReportSchemeLiteral:
    """Infer the reporting scheme from the prompt unless an explicit non-custom scheme is provided."""
    if explicit_scheme and explicit_scheme in SCHEME_LABELS and explicit_scheme != "custom":
        return explicit_scheme  # type: ignore[return-value]
    q_lower = (question or "").lower()
    for scheme, needles in _SCHEME_KEYWORDS:
        if any(needle in q_lower for needle in needles):
            return scheme
    return "executive_brief"


def _prompt_tokens(question: str) -> List[str]:
    raw = _TOKEN_RE.findall((question or "").lower())
    return list(dict.fromkeys(tok for tok in raw if len(tok) >= 2 and tok not in _STOPWORDS))


def rank_nodes_for_prompt(
    nodes: List[Dict[str, Any]],
    question: str,
) -> List[Dict[str, Any]]:
    """Order scoped nodes by lexical relevance to the exact prompt, tie-breaking by composite score."""
    tokens = _prompt_tokens(question)
    if not tokens or len(nodes) <= 1:
        return list(nodes)

    def _score_node(node: Dict[str, Any]) -> Tuple[int, float]:
        haystack = " ".join(
            [
                str(node.get("title", "")),
                str(node.get("summary_executive", "")),
                str(node.get("summary_technical", "")),
                str(node.get("summary_contrarian", "")),
                str(node.get("claim_vendor", "")),
                str(node.get("claim_builder", "")),
                str(node.get("claim_production", "")),
                " ".join(node.get("industry_verticals") or []),
            ]
        ).lower()
        title_lower = str(node.get("title", "")).lower()
        hits = sum((3 if t in title_lower else 1) for t in tokens if t in haystack)
        return (hits, float(node.get("composite_score", 0.0)))

    return sorted(nodes, key=_score_node, reverse=True)


def rank_citations_for_prompt(
    citations: List[Any],
    ranked_node_titles: List[str],
    question: str,
) -> List[Any]:
    """Prioritize verified citations matching the prompt and top-ranked report topics."""
    tokens = _prompt_tokens(question)
    title_rank = {title: idx for idx, title in enumerate(ranked_node_titles)}

    def _score_cit(cit: Any) -> Tuple[int, int]:
        text = f"{cit.node_title} {cit.source_name} {cit.exact_quote}".lower()
        hits = sum(1 for t in tokens if t in text)
        pos = title_rank.get(cit.node_title, 99)
        return (hits, -pos)

    return sorted(citations, key=_score_cit, reverse=True)


def build_prompted_report_fallback(
    *,
    question: str,
    variant_lens: str,
    selected_nodes: List[Dict[str, Any]],
    citations: List[Any],
    notes_included: List[str],
    explicit_scheme: str | None = None,
) -> Tuple[CopilotLLMGeneration, ReportSchemeLiteral, List[Dict[str, Any]], List[Any]]:
    """Build a structured report whose thesis, findings, risks & 90-day plan reflect the exact prompt."""
    scheme = detect_report_scheme(question, explicit_scheme)
    ranked_nodes = rank_nodes_for_prompt(selected_nodes, question)
    ranked_citations = rank_citations_for_prompt(
        citations, [str(n.get("title", "")) for n in ranked_nodes], question
    )

    pub_count = sum(1 for c in ranked_citations if c.provenance_license == "public")
    sub_count = sum(1 for c in ranked_citations if c.provenance_license == "subscriber_licensed")
    lead = ranked_nodes[0] if ranked_nodes else None
    lead_title = str(lead["title"]) if lead else "selected enterprise AI topics"
    second_title = str(ranked_nodes[1]["title"]) if len(ranked_nodes) > 1 else lead_title
    prompt_focus = " ".join((question or "").strip().split())
    prompt_excerpt = prompt_focus[:135] + ("…" if len(prompt_focus) > 135 else "")

    lead_lens_summary = (
        str(lead["summary_technical"]) if (lead and variant_lens == "cto")
        else str(lead["summary_contrarian"]) if (lead and variant_lens == "contrarian")
        else str(lead["summary_executive"]) if lead
        else "Verified production telemetry confirms measurable ROI only with deterministic guardrails."
    )
    evidence_tail = (
        f"({pub_count} public + {sub_count} subscriber sources verified"
        f"{f', plus {len(notes_included)} private field notes' if notes_included else ''})."
    )

    if scheme == "claim_comparison":
        exec_answer = (
            f"Claim-vs.-Reality Assessment for “{prompt_excerpt}”: Led by {lead_title}, vendor promises "
            f"routinely overstate autonomous drop-in savings while audited production teams succeed only "
            f"by constraining scope and enforcing verifiable guardrails. {lead_lens_summary} {evidence_tail}"
        )
        findings = [
            f"{n['title']} (Score {n['composite_score']}): Vendor claims “{n['claim_vendor']}” — "
            f"Builder reality: {n['claim_builder']} — Audited proof: {n['claim_production']}"
            for n in ranked_nodes[:4]
        ]
        actions = [
            f"Days 1–30 (Claim Audit): Benchmark vendor PoCs against {lead_title} builder failure modes before signing multi-year commitments.",
            f"Days 31–60 (Controlled Proof): Run shadow production evaluations across {lead_title} and {second_title} using locked primary evidence metrics.",
            "Days 61–90 (Production Gate): Fund only workflows meeting audited EBIT/latency proof gates and decommission unverified pilots.",
        ]
    elif scheme == "governance_audit":
        exec_answer = (
            f"Governance & Risk Readout for “{prompt_excerpt}”: Regulatory and security posture across "
            f"{len(ranked_nodes)} scoped topics centers on {lead_title}. {lead_lens_summary} {evidence_tail}"
        )
        findings = [
            f"{n['title']} (Score {n['composite_score']}): {n['summary_contrarian']} Production proof: {n['claim_production']}"
            for n in ranked_nodes[:4]
        ]
        actions = [
            f"Days 1–30 (Policy Baseline): Map {lead_title} controls to EU AI Act Annex IV, NIST AI 600-1, and OCC SR 11-7 evidence artifacts.",
            "Days 31–60 (Zero-Trust Enforcement): Block unproxied stdio tool access and enforce OAuth 2.1 + RLS-scoped MCP mediation with immutable audit logs.",
            f"Days 61–90 (Audit Sign-Off): Complete third-party model-risk validation and continuous citation provenance monitoring across {second_title}.",
        ]
    elif scheme == "architecture_tco":
        exec_answer = (
            f"Architecture & TCO Synthesis for “{prompt_excerpt}”: Infrastructure decisions across "
            f"{len(ranked_nodes)} topics are anchored by {lead_title}. {lead_lens_summary} {evidence_tail}"
        )
        findings = [
            f"{n['title']} (Score {n['composite_score']}): {n['summary_technical']}"
            for n in ranked_nodes[:4]
        ]
        actions = [
            f"Days 1–30 (Topology Benchmark): Profile TTFT, p99 latency, and token/query TCO for {lead_title} on representative enterprise traffic.",
            f"Days 31–60 (Data & Serving Consolidation): Unify vector/graph workloads on PostgreSQL 17 (pgvector + AGE) and validate {second_title} scaling bounds.",
            "Days 61–90 (SLA Production Cutover): Enforce deterministic state-machine routing, grammar-constrained outputs, and automated latency SLO alerts.",
        ]
    elif scheme == "execution_roadmap":
        exec_answer = (
            f"90-Day Execution Plan for “{prompt_excerpt}”: Sequenced across {len(ranked_nodes)} priority "
            f"topics starting with {lead_title} and {second_title}. {lead_lens_summary} {evidence_tail}"
        )
        findings = [
            f"{n['title']} (Score {n['composite_score']}): {n['claim_production']} ({n['maturity_stage'].replace('_', ' ')})"
            for n in ranked_nodes[:4]
        ]
        actions = [
            f"Days 1–30 (Foundation & Scope): Lock executive KPIs, RLS data boundaries, and baseline benchmarks for {lead_title}.",
            f"Days 31–60 (Deterministic Pilot): Ship constrained production workflow combining {lead_title} with {second_title} under human escalation gates.",
            "Days 61–90 (Scale & Boardroom Readout): Expand verified workflows across business units and publish audited ROI & compliance telemetry.",
        ]
    else:
        exec_answer = (
            f"Executive Report for “{prompt_excerpt}”: Across {len(ranked_nodes)} scoped signals led by "
            f"{lead_title}, {lead_lens_summary} {evidence_tail}"
        )
        findings = [
            f"{n['title']} (Score {n['composite_score']}): "
            f"{n['summary_technical'] if variant_lens == 'cto' else n['summary_contrarian'] if variant_lens == 'contrarian' else n['summary_executive']}"
            for n in ranked_nodes[:4]
        ]
        actions = [
            f"Days 1–30 (Governance & Provenance): Establish verified citation and risk gates around {lead_title}.",
            f"Days 31–60 (Architecture & Integration): Operationalize {second_title} on consolidated RLS-enforced infrastructure.",
            "Days 61–90 (Measured Scale): Deploy production workflows with audited ROI tracking and quarterly executive reviews.",
        ]

    risks = [
        f"{n['title']}: {n['summary_contrarian']}"
        for n in ranked_nodes[:3]
    ]
    gen = CopilotLLMGeneration(
        executive_answer=exec_answer,
        architectural_implications=findings,
        contrarian_risks=risks,
        recommended_90_day_actions=actions,
    )
    return gen, scheme, ranked_nodes, ranked_citations


__all__ = [
    "ReportSchemeLiteral",
    "SCHEME_LABELS",
    "build_prompted_report_fallback",
    "detect_report_scheme",
    "rank_citations_for_prompt",
    "rank_nodes_for_prompt",
]
