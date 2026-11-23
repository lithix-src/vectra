import type { SavedBriefItem, VariantLens } from "../types/vectra";

const LENS_SHORT_LABELS: Record<VariantLens, string> = {
  c_suite: "Executive",
  cto: "Architect",
  contrarian: "Skeptic",
};

export function formatBriefLensTag(lens: VariantLens): string {
  return LENS_SHORT_LABELS[lens] || "Executive";
}

export function summarizeBriefQuestion(question: string, maxLen = 84): string {
  const clean = (question || "").replace(/\s+/g, " ").trim();
  if (!clean) return "Untitled synthesis";
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(12, maxLen - 1)).trimEnd()}…`;
}

export function upsertBriefHistory(
  existing: SavedBriefItem[],
  incoming: SavedBriefItem,
  maxItems = 25
): SavedBriefItem[] {
  const deduped = existing.filter((item) => item.brief_id !== incoming.brief_id);
  return [incoming, ...deduped].slice(0, Math.max(1, maxItems));
}

export function removeBriefFromHistory(
  existing: SavedBriefItem[],
  briefId: string
): SavedBriefItem[] {
  return existing.filter((item) => item.brief_id !== briefId);
}
