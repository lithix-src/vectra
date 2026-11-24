export const DEFAULT_TENANT_USER_ID =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_VECTRA_USER_ID?.trim()) || "erik";
export const DEFAULT_TENANT_ORG_ID =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_VECTRA_ORG_ID?.trim()) ||
  "vectra-advisory";
export const VECTRA_AUTH_TOKEN_KEY = "vectra_auth_token";

export class VectraApiError extends Error {
  readonly status: number;
  readonly path: string;
  readonly payload?: unknown;

  constructor(message: string, status: number, path: string, payload?: unknown) {
    super(message);
    this.name = "VectraApiError";
    this.status = status;
    this.path = path;
    this.payload = payload;
  }
}

export interface VectraFetchOptions extends RequestInit {
  includeTenant?: boolean;
  json?: unknown;
}

export function buildVectraUrl(path: string, includeTenant = true): string {
  if (!includeTenant) return path;
  const [base, existingQuery = ""] = path.split("?");
  const params = new URLSearchParams(existingQuery);
  if (!params.has("tenant_user_id")) params.set("tenant_user_id", DEFAULT_TENANT_USER_ID);
  if (!params.has("tenant_org_id")) params.set("tenant_org_id", DEFAULT_TENANT_ORG_ID);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

function buildRequestHeaders(init?: VectraFetchOptions): Headers {
  const headers = new Headers(init?.headers);
  if (init?.json !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Authorization") && typeof window !== "undefined") {
    try {
      const token = window.localStorage.getItem(VECTRA_AUTH_TOKEN_KEY);
      if (token && token.trim()) {
        headers.set("Authorization", `Bearer ${token.trim()}`);
      }
    } catch {
      // Storage may be unavailable in restricted contexts.
    }
  }
  return headers;
}

async function extractErrorDetail(res: Response): Promise<{ message: string; payload?: unknown }> {
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const payload = await res.json().catch(() => null);
    if (payload && typeof payload === "object") {
      const record = payload as Record<string, unknown>;
      const detail = record.detail ?? record.message ?? record.error;
      if (typeof detail === "string" && detail.trim()) {
        return { message: detail.trim(), payload };
      }
    }
    return { message: `API request failed (HTTP ${res.status})`, payload };
  }
  const text = (await res.text().catch(() => "")).trim();
  return { message: text || `API request failed (HTTP ${res.status})` };
}

export async function vectraFetchResponse(
  path: string,
  init?: VectraFetchOptions
): Promise<Response> {
  const { includeTenant = true, json, ...rest } = init ?? {};
  const url = buildVectraUrl(path, includeTenant);
  const headers = buildRequestHeaders(init);
  const body = json !== undefined ? JSON.stringify(json) : rest.body;

  let res: Response;
  try {
    res = await fetch(url, { ...rest, headers, body });
  } catch (err) {
    const reason = err instanceof Error && err.message ? err.message : "Network unreachable";
    throw new VectraApiError(`Network error calling ${path}: ${reason}`, 0, path);
  }

  if (!res.ok) {
    const { message, payload } = await extractErrorDetail(res);
    throw new VectraApiError(message, res.status, path, payload);
  }
  return res;
}

export async function vectraFetch<T = unknown>(
  path: string,
  init?: VectraFetchOptions
): Promise<T> {
  const res = await vectraFetchResponse(path, init);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function vectraFetchBlob(
  path: string,
  init?: VectraFetchOptions
): Promise<Blob> {
  const res = await vectraFetchResponse(path, init);
  return await res.blob();
}

export function getErrorMessage(err: unknown, fallback = "API request failed"): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}
