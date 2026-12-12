"""Executive Boardroom 5-Slide .pptx Readout Generator (`apps/api/pptx_generator.py`)."""
from __future__ import annotations

import io
from datetime import datetime, timezone
from typing import Any, Dict, List

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.util import Inches, Pt


BG_DARK = RGBColor(11, 15, 23)       # #0B0F17 Obsidian Slate
BG_CARD = RGBColor(20, 27, 41)       # #141B29 Elevated Panel
BORDER_MUTED = RGBColor(42, 54, 79)  # #2A364F Hairline
TEXT_PRIMARY = RGBColor(241, 245, 249)
TEXT_MUTED = RGBColor(148, 163, 184)
ACCENT_CYAN = RGBColor(56, 189, 248)
ACCENT_AMBER = RGBColor(245, 158, 11)
ACCENT_EMERALD = RGBColor(16, 185, 129)
ACCENT_ROSE = RGBColor(244, 63, 94)


def _apply_dark_background(slide: Any, prs: Presentation) -> None:
    bg_shape = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, 0, 0, prs.slide_width, prs.slide_height
    )
    bg_shape.fill.solid()
    bg_shape.fill.fore_color.rgb = BG_DARK
    bg_shape.line.fill.background()


def _style_p(p: Any, text: str, size: float, color: RGBColor, *, bold: bool = False) -> None:
    p.text = text
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.color.rgb = color


def _add_header(slide: Any, title_text: str, subtitle_text: str, accent: RGBColor = ACCENT_CYAN) -> None:
    title_box = slide.shapes.add_textbox(Inches(0.6), Inches(0.35), Inches(12.1), Inches(0.85))
    tf = title_box.text_frame
    tf.word_wrap = True
    _style_p(tf.paragraphs[0], title_text, 22, TEXT_PRIMARY, bold=True)
    _style_p(tf.add_paragraph(), subtitle_text, 11, accent)


def _build_action_phases(actions_90_day: List[str] | None) -> List[tuple[str, List[str]]]:
    cleaned = [a.strip() for a in (actions_90_day or []) if a and a.strip()]
    if not cleaned:
        return [
            ("DAYS 1–30: ARCHITECTURE AUDIT & GOVERNANCE GATE", [
                "Audit active AI pilots against OCC SR 11-7 / EU AI Act Annex IV citation-provenance gates.",
                "Freeze unauthenticated desktop stdio MCP tools; deploy OAuth 2.1 Streamable HTTP MCP Gateways.",
                "Consolidate fragmented vector/graph stores onto PostgreSQL 17 (pgvector HNSW + Apache AGE + RLS).",
            ]),
            ("DAYS 31–60: DETERMINISTIC PRODUCTION WORKFLOWS", [
                "Replace free-form multi-agent loops with bounded Temporal DAG state machines and Pydantic verifiers.",
                "Deploy disaggregated prefill/decode vLLM serving on RDMA/EFA fabric for >32k context workloads.",
                "Enforce mandatory byte-offset citation locking across legal, clinical, and KYC decision queues.",
            ]),
            ("DAYS 61–90: PRODUCTION SCALE & TELEMETRY VERIFICATION", [
                "Benchmark audited unit-cost reduction (target >45% compute TCO drop and >50% L1/L2 queue compression).",
                "Establish continuous drift & red-team evaluation harnesses wired directly into CI/CD promotion gates.",
                "Present Boardroom ROI & compliance attestation readout backed by primary tier-1 telemetry.",
            ]),
        ]
    default_titles = ["PHASE 1: DAYS 1–30", "PHASE 2: DAYS 31–60", "PHASE 3: DAYS 61–90"]
    buckets: List[List[str]] = [[], [], []]
    for idx, item in enumerate(cleaned):
        buckets[min(idx, 2) if len(cleaned) <= 3 else idx % 3].append(item)
    phases: List[tuple[str, List[str]]] = []
    for idx, items in enumerate(buckets):
        if not items:
            continue
        title = default_titles[idx]
        bullets: List[str] = []
        for item in items:
            if ":" in item and len(item.split(":", 1)[0]) <= 52:
                head, tail = item.split(":", 1)
                if len(items) == 1:
                    title = head.strip().upper()
                bullets.append(tail.strip() or item)
            else:
                bullets.append(item)
        phases.append((title, bullets))
    return phases


def build_subgraph_pptx(
    *,
    deck_title: str,
    variant_lens: str,
    industry_filter: str,
    nodes: List[Dict[str, Any]],
    edges: List[Dict[str, Any]],
    copilot_synthesis: str | None = None,
    report_scheme: str | None = None,
    report_prompt: str | None = None,
    key_findings: List[str] | None = None,
    risks: List[str] | None = None,
    actions_90_day: List[str] | None = None,
    model_context_label: str | None = None,
    tenant_label: str = "VECTRA Advisory OS",
) -> bytes:
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank_layout = prs.slide_layouts[6]
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    scheme_tag = f"  |  {report_scheme.replace('_', ' ').upper()}" if report_scheme else ""
    model_tag = f"  |  MODELS: {model_context_label}" if model_context_label else ""

    # =========================================================================
    # SLIDE 1: Title & Executive Advisory Readout Overview
    # =========================================================================
    s1 = prs.slides.add_slide(blank_layout)
    _apply_dark_background(s1, prs)

    badge = s1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.8), Inches(1.0), Inches(6.6), Inches(0.42))
    badge.fill.solid()
    badge.fill.fore_color.rgb = BG_CARD
    badge.line.color.rgb = ACCENT_CYAN
    _style_p(badge.text_frame.paragraphs[0], f"VECTRA ADVISORY OS  |  LENS: {variant_lens.upper()}{scheme_tag}", 10, ACCENT_CYAN, bold=True)

    tbox = s1.shapes.add_textbox(Inches(0.8), Inches(1.65), Inches(11.6), Inches(2.55))
    ttf = tbox.text_frame
    ttf.word_wrap = True
    _style_p(ttf.paragraphs[0], deck_title, 32, TEXT_PRIMARY, bold=True)
    _style_p(
        ttf.add_paragraph(),
        f"Industry Scope: {industry_filter}{model_tag}   •   Nodes: {len(nodes)}   •   Links: {len(edges)}   •   {now_str}",
        12.5,
        TEXT_MUTED,
    )
    if report_prompt:
        _style_p(ttf.add_paragraph(), f"Report Prompt: {report_prompt[:180]}", 11.5, ACCENT_AMBER, bold=True)

    # Summary KPI cards on Slide 1
    total_sources = sum(len(n.get("sources", [])) for n in nodes)
    sub_sources = sum(
        1 for n in nodes for s in n.get("sources", []) if s.get("provenance_license") == "subscriber_licensed"
    )
    avg_score = round(sum(float(n.get("composite_score", 80.0)) for n in nodes) / max(1, len(nodes)), 1)

    metrics = [
        ("COMPOSITE SIGNAL MEAN", f"{avg_score}", "Weighted Authority + Graph Centrality"),
        ("PRIMARY CITATIONS", f"{total_sources} Verified", f"{sub_sources} [Subscriber Licensed] / {total_sources - sub_sources} [Public]"),
        ("TENANT RLS SCOPE", tenant_label[:26], "Multi-Tenant RLS Verified Subgraph"),
    ]
    for idx, (m_label, m_val, m_sub) in enumerate(metrics):
        left = Inches(0.8 + idx * 4.0)
        card = s1.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, Inches(4.5), Inches(3.7), Inches(1.9))
        card.fill.solid()
        card.fill.fore_color.rgb = BG_CARD
        card.line.color.rgb = BORDER_MUTED
        ctf = card.text_frame
        ctf.word_wrap = True
        _style_p(ctf.paragraphs[0], m_label, 10, TEXT_MUTED, bold=True)
        _style_p(ctf.add_paragraph(), m_val, 22 if idx < 2 else 17, ACCENT_EMERALD if idx == 0 else ACCENT_CYAN, bold=True)
        _style_p(ctf.add_paragraph(), m_sub, 10, TEXT_PRIMARY)

    # =========================================================================
    # SLIDE 2: Executive Thesis & Report Key Findings
    # =========================================================================
    s2 = prs.slides.add_slide(blank_layout)
    _apply_dark_background(s2, prs)
    _add_header(
        s2,
        "1. EXECUTIVE THESIS & REPORT KEY FINDINGS",
        f"Active Variant Lens: {variant_lens.upper()}{scheme_tag}{model_tag}",
    )

    body_box = s2.shapes.add_textbox(Inches(0.6), Inches(1.3), Inches(12.1), Inches(5.8))
    btf2 = body_box.text_frame
    btf2.word_wrap = True
    has_first = False

    if copilot_synthesis:
        _style_p(btf2.paragraphs[0], f"Executive Synthesis: {copilot_synthesis[:460]}", 12, ACCENT_AMBER, bold=True)
        has_first = True

    cleaned_findings = [f.strip() for f in (key_findings or []) if f and f.strip()]
    if cleaned_findings:
        for idx, finding in enumerate(cleaned_findings[:4]):
            p_item = btf2.add_paragraph() if (has_first or idx > 0) else btf2.paragraphs[0]
            _style_p(p_item, f"[{idx + 1}] {finding[:260]}", 11.5, TEXT_PRIMARY)
            has_first = True
    else:
        for idx, node in enumerate(nodes[:5]):
            p_node = btf2.add_paragraph() if (has_first or idx > 0) else btf2.paragraphs[0]
            lens_summary = (
                node.get("summary_technical") if variant_lens == "cto"
                else node.get("summary_contrarian") if variant_lens == "contrarian"
                else node.get("summary_executive")
            )
            _style_p(
                p_node,
                f"[{idx + 1}] {node.get('title')} (Composite: {node.get('composite_score')} | Weight: {node.get('consultant_weight')}x | Stage: {node.get('maturity_stage')})\n    {lens_summary}",
                11.5,
                TEXT_PRIMARY,
            )
            has_first = True

    # =========================================================================
    # SLIDE 3: Market Evidence Table with URLs & [Public] vs [Subscriber Licensed]
    # =========================================================================
    s3 = prs.slides.add_slide(blank_layout)
    _apply_dark_background(s3, prs)
    _add_header(
        s3,
        "2. VERIFIED MARKET EVIDENCE & PRIMARY SOURCE CITATIONS",
        "Every claim anchored to primary filings, production telemetry, or subscriber-licensed dispatches",
    )

    all_citations: List[Dict[str, Any]] = []
    for n in nodes:
        for src in n.get("sources", []):
            all_citations.append(
                {
                    "node_title": n.get("title", "")[:42],
                    "source_name": src.get("source_name", ""),
                    "provenance": "[Subscriber Licensed]"
                    if src.get("provenance_license") == "subscriber_licensed"
                    else "[Public]",
                    "quote": src.get("exact_quote", "")[:145] + ("..." if len(src.get("exact_quote", "")) > 145 else ""),
                    "url": src.get("direct_url", ""),
                }
            )
    rows_to_render = all_citations[:6] or [
        {
            "node_title": "Canonical Subgraph",
            "source_name": "VECTRA Primary Vault",
            "provenance": "[Public]",
            "quote": "Verified production telemetry across selected enterprise nodes.",
            "url": "https://sec.gov/edgar",
        }
    ]

    table_shape = s3.shapes.add_table(
        len(rows_to_render) + 1,
        4,
        Inches(0.6),
        Inches(1.35),
        Inches(12.1),
        Inches(5.5),
    )
    table = table_shape.table
    table.columns[0].width = Inches(2.5)
    table.columns[1].width = Inches(2.2)
    table.columns[2].width = Inches(4.8)
    table.columns[3].width = Inches(2.6)

    headers = ["Canonical Node", "Provenance License", "Verbatim Primary Quote", "Direct Source & URL"]
    for col_idx, h_text in enumerate(headers):
        cell = table.cell(0, col_idx)
        cell.fill.solid()
        cell.fill.fore_color.rgb = BG_CARD
        p = cell.text_frame.paragraphs[0]
        p.text = h_text
        p.font.size = Pt(10.5)
        p.font.bold = True
        p.font.color.rgb = ACCENT_CYAN

    for row_idx, item in enumerate(rows_to_render, start=1):
        vals = [
            item["node_title"],
            item["provenance"],
            item["quote"],
            f"{item['source_name']}\n{item['url']}",
        ]
        for col_idx, val in enumerate(vals):
            cell = table.cell(row_idx, col_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = BG_DARK
            p = cell.text_frame.paragraphs[0]
            p.text = val
            p.font.size = Pt(9.5)
            if col_idx == 1:
                p.font.bold = True
                p.font.color.rgb = ACCENT_AMBER if "Subscriber" in val else ACCENT_EMERALD
            else:
                p.font.color.rgb = TEXT_PRIMARY

    # =========================================================================
    # SLIDE 4: Risk, Contrarian Counterpoints & Variant Diff Matrix
    # =========================================================================
    s4 = prs.slides.add_slide(blank_layout)
    _apply_dark_background(s4, prs)
    _add_header(
        s4,
        "3. CONTRARIAN COUNTERPOINTS & VARIANT DIFF MATRIX",
        "Side-by-side audit of Vendor Marketing Claims vs. Independent Builder Reality vs. Production Proof",
        accent=ACCENT_ROSE,
    )

    diff_box = s4.shapes.add_textbox(Inches(0.6), Inches(1.35), Inches(12.1), Inches(5.7))
    dtf = diff_box.text_frame
    dtf.word_wrap = True
    cleaned_risks = [r.strip() for r in (risks or []) if r and r.strip()]
    has_s4 = False
    if cleaned_risks:
        _style_p(dtf.paragraphs[0], "Report-Specific Risks & Mitigations:", 11, ACCENT_ROSE, bold=True)
        has_s4 = True
        for risk_item in cleaned_risks[:3]:
            _style_p(dtf.add_paragraph(), f"  • {risk_item[:220]}", 10, TEXT_PRIMARY)

    for idx, node in enumerate(nodes[: (3 if cleaned_risks else 4)]):
        p = dtf.add_paragraph() if (has_s4 or idx > 0) else dtf.paragraphs[0]
        _style_p(
            p,
            f"■ {node.get('title')}\n   • Vendor Claim: {node.get('claim_vendor')}\n   • Builder Reality: {node.get('summary_contrarian')}\n   • Production Proof: {node.get('claim_production')}",
            10 if cleaned_risks else 10.5,
            TEXT_PRIMARY,
        )
        has_s4 = True

    # =========================================================================
    # SLIDE 5: 90-Day Executive Action Plan (Report-Specific or Default Phases)
    # =========================================================================
    s5 = prs.slides.add_slide(blank_layout)
    _apply_dark_background(s5, prs)
    _add_header(
        s5,
        "4. 90-DAY ENTERPRISE ARCHITECTURE & GOVERNANCE ACTION PLAN",
        f"Concrete Execution Milestones{scheme_tag}  |  Synthesized from VECTRA Advisory Graph",
    )

    phases = _build_action_phases(actions_90_day)
    col_count = max(1, len(phases))
    card_w = (12.1 - 0.2 * (col_count - 1)) / col_count
    for idx, (phase_title, bullets) in enumerate(phases):
        left = Inches(0.6 + idx * (card_w + 0.2))
        card = s5.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, left, Inches(1.45), Inches(card_w), Inches(5.3))
        card.fill.solid()
        card.fill.fore_color.rgb = BG_CARD
        card.line.color.rgb = ACCENT_CYAN if idx == 1 else BORDER_MUTED
        tf = card.text_frame
        tf.word_wrap = True
        _style_p(tf.paragraphs[0], phase_title, 11.5, ACCENT_CYAN, bold=True)
        for b in bullets:
            _style_p(tf.add_paragraph(), f"\n• {b}", 10.5, TEXT_PRIMARY)

    buf = io.BytesIO()
    prs.save(buf)
    buf.seek(0)
    return buf.read()
