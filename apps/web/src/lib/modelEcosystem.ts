import type { CanonicalNodeItem, ModelEcosystemProfile } from "../types/vectra";

export type ModelPresetId = "all" | "business_popular" | "oss_top3";

export interface NodeModelFitResult {
  matches: boolean;
  score: number;
  matchedLabels: string[];
}

export function shortModelLabel(profile: ModelEcosystemProfile): string {
  const base = profile.name.split(" (")[0].trim();
  return profile.category === "oss_top3" ? `#${profile.rank} ${base}` : base;
}

export function resolveSelectedModels(
  activeModelIds: string[],
  allModels: ModelEcosystemProfile[]
): ModelEcosystemProfile[] {
  if (!activeModelIds.length || activeModelIds.includes("all")) return [];
  const wanted = new Set(activeModelIds.map((id) => id.toLowerCase()));
  const expanded: ModelEcosystemProfile[] = [];
  const seen = new Set<string>();
  for (const m of allModels) {
    const hit =
      wanted.has(m.id.toLowerCase()) ||
      (wanted.has("business_popular") && m.category === "business") ||
      (wanted.has("oss_top3") && m.category === "oss_top3");
    if (hit && !seen.has(m.id)) {
      seen.add(m.id);
      expanded.push(m);
    }
  }
  return expanded;
}

export function detectActiveModelPreset(
  selected: ModelEcosystemProfile[],
  allModels: ModelEcosystemProfile[]
): ModelPresetId | "custom" {
  if (selected.length === 0) return "all";
  const biz = allModels.filter((m) => m.category === "business").map((m) => m.id);
  const oss = allModels.filter((m) => m.category === "oss_top3").map((m) => m.id);
  const selIds = new Set(selected.map((m) => m.id));
  if (biz.length > 0 && selIds.size === biz.length && biz.every((id) => selIds.has(id))) {
    return "business_popular";
  }
  if (oss.length > 0 && selIds.size === oss.length && oss.every((id) => selIds.has(id))) {
    return "oss_top3";
  }
  return "custom";
}

export function formatModelContextLabel(
  selected: ModelEcosystemProfile[],
  allModels: ModelEcosystemProfile[]
): string {
  const preset = detectActiveModelPreset(selected, allModels);
  if (preset === "all") return "All Models";
  if (preset === "business_popular") return "Popular Business";
  if (preset === "oss_top3") return "Top 3 OSS";
  if (selected.length <= 2) return selected.map(shortModelLabel).join(" + ");
  return `${shortModelLabel(selected[0])} +${selected.length - 1}`;
}

export function applyModelPreset(
  preset: ModelPresetId,
  allModels: ModelEcosystemProfile[]
): string[] {
  if (preset === "all") return [];
  if (preset === "business_popular") {
    return allModels.filter((m) => m.category === "business").map((m) => m.id);
  }
  return allModels.filter((m) => m.category === "oss_top3").map((m) => m.id);
}

export function toggleModelSelection(currentIds: string[], modelId: string): string[] {
  return currentIds.includes(modelId)
    ? currentIds.filter((id) => id !== modelId)
    : [...currentIds, modelId];
}

export function evaluateModelContextFit(
  node: CanonicalNodeItem,
  selected: ModelEcosystemProfile[]
): NodeModelFitResult {
  if (selected.length === 0) return { matches: true, score: 0, matchedLabels: [] };
  const haystack = [
    node.title,
    node.summary_executive,
    node.summary_technical,
    node.summary_contrarian,
    node.claim_vendor,
    node.claim_builder,
    node.claim_production,
    ...(node.industry_verticals || []),
    ...(node.sources || []).map((s) => `${s.source_name} ${s.exact_quote}`),
  ]
    .join(" ")
    .toLowerCase();

  let score = 0;
  const matchedLabels: string[] = [];
  for (const prof of selected) {
    const hits = (prof.keywords || []).filter((kw) => kw && haystack.includes(kw.toLowerCase()));
    if (hits.length > 0) {
      score += hits.length;
      matchedLabels.push(shortModelLabel(prof));
    }
  }
  return { matches: score > 0, score, matchedLabels };
}
