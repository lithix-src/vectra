import type { ReportScheme, SavedReportItem } from "../types/vectra";

export const REPORT_SCHEME_META: Record<
  ReportScheme,
  { label: string; badgeClass: string }
> = {
  executive_brief: {
    label: "Executive Brief",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  claim_comparison: {
    label: "Claim vs. Reality",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/35",
  },
  governance_audit: {
    label: "Governance & Risk",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  },
  architecture_tco: {
    label: "Architecture & TCO",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
  execution_roadmap: {
    label: "90-Day Roadmap",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
  custom: {
    label: "Custom Report",
    badgeClass: "bg-slate-700/60 text-slate-200 border-slate-600",
  },
};

export function deriveReportTitle(prompt: string, maxLen = 64): string {
  const clean = (prompt || "").replace(/\s+/g, " ").trim();
  if (!clean) return "Untitled Intelligence Report";
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(16, maxLen - 1)).replace(/[\s.,;:]+$/, "")}…`;
}

export function filterSavedReports(
  reports: SavedReportItem[],
  query: string
): SavedReportItem[] {
  const q = (query || "").trim().toLowerCase();
  if (!q) return reports;
  return reports.filter((r) => {
    const haystack = `${r.title} ${r.prompt} ${r.report_scheme} ${r.industry_vertical}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function upsertSavedReport(
  existing: SavedReportItem[],
  incoming: SavedReportItem,
  maxItems = 40
): SavedReportItem[] {
  const rest = existing.filter((r) => r.report_id !== incoming.report_id);
  return [incoming, ...rest].slice(0, Math.max(1, maxItems));
}

export function removeSavedReport(
  existing: SavedReportItem[],
  reportId: string
): SavedReportItem[] {
  return existing.filter((r) => r.report_id !== reportId);
}
