import type { CanonicalNodeItem } from "@/types/vectra";

export type KnowledgeSortMode = "ranked" | "latest";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;

function parseTimestampMs(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Return the newest citation `published_at` timestamp (ms) across `node.sources`, or `0`.
 */
export function getLatestSourceTimestamp(node: CanonicalNodeItem): number {
  let latest = 0;
  const sources = node.sources ?? [];
  for (const src of sources) {
    const ts = parseTimestampMs(src?.published_at);
    if (ts > latest) latest = ts;
  }
  return latest;
}

/**
 * Format a timestamp into a compact, timezone-deterministic freshness badge
 * (e.g., `"Just now"`, `"15m ago"`, `"4h ago"`, `"2d ago"`, `"Nov 18"`).
 */
export function formatRelativeFreshness(
  isoOrMs: string | number | null | undefined,
  nowMs: number = Date.now()
): string {
  const ts = parseTimestampMs(isoOrMs);
  if (ts === 0) return "";

  const diffMs = nowMs - ts;
  if (diffMs < MINUTE_MS) return "Just now";
  if (diffMs < HOUR_MS) return `${Math.floor(diffMs / MINUTE_MS)}m ago`;
  if (diffMs < DAY_MS) return `${Math.floor(diffMs / HOUR_MS)}h ago`;
  if (diffMs < WEEK_MS) return `${Math.floor(diffMs / DAY_MS)}d ago`;

  const dt = new Date(ts);
  return `${SHORT_MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

/**
 * Pure non-mutating sort of knowledge topics:
 * - `"ranked"`: `composite_score` DESC, tie-broken by latest source timestamp DESC.
 * - `"latest"`: newest citation `published_at` DESC, tie-broken by `composite_score` DESC.
 */
export function sortKnowledgeNodes(
  nodes: CanonicalNodeItem[],
  mode: KnowledgeSortMode
): CanonicalNodeItem[] {
  const latestMap = new Map<string, number>();
  for (const node of nodes) {
    latestMap.set(node.id, getLatestSourceTimestamp(node));
  }

  return [...nodes].sort((a, b) => {
    const scoreDiff = b.composite_score - a.composite_score;
    const timeDiff = (latestMap.get(b.id) ?? 0) - (latestMap.get(a.id) ?? 0);

    if (mode === "latest") {
      if (timeDiff !== 0) return timeDiff;
      if (scoreDiff !== 0) return scoreDiff;
      return a.title.localeCompare(b.title);
    }

    if (scoreDiff !== 0) return scoreDiff;
    if (timeDiff !== 0) return timeDiff;
    return a.title.localeCompare(b.title);
  });
}
