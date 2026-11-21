"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Trash2, X } from "lucide-react";
import {
  DEFAULT_TENANT_ORG_ID,
  DEFAULT_TENANT_USER_ID,
  getErrorMessage,
  VECTRA_AUTH_TOKEN_KEY,
  vectraFetch,
} from "@/lib/apiClient";

export interface AuthSessionModalProps {
  open: boolean;
  onClose: () => void;
  hasSignedToken: boolean;
  onTokenChange: (hasToken: boolean) => void;
  onTriggerToast: (msg: string) => void;
}

interface MintTokenResponse {
  access_token: string;
  user_id: string;
  org_id: string;
  auth_mode: string;
}

function maskToken(token: string): string {
  const t = token.trim();
  return t.length <= 24 ? `${t.slice(0, 8)}••••` : `${t.slice(0, 14)}••••${t.slice(-8)}`;
}

function readStoredToken(): string {
  if (typeof window === "undefined") return "";
  try { return (window.localStorage.getItem(VECTRA_AUTH_TOKEN_KEY) || "").trim(); } catch { return ""; }
}

export function AuthSessionModal({
  open, onClose, hasSignedToken, onTokenChange, onTriggerToast,
}: AuthSessionModalProps) {
  const [storedToken, setStoredToken] = useState("");
  const [authSecret, setAuthSecret] = useState("");
  const [ttlSeconds, setTtlSeconds] = useState(86400);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const token = readStoredToken();
    setStoredToken(token);
    setErrorMsg(null);
    onTokenChange(Boolean(token));
  }, [open, onTokenChange]);

  if (!open) return null;
  const activeToken = storedToken || (hasSignedToken ? readStoredToken() : "");

  const handleMintToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const payload: Record<string, string | number> = {
        user_id: DEFAULT_TENANT_USER_ID,
        org_id: DEFAULT_TENANT_ORG_ID,
        ttl_seconds: ttlSeconds,
      };
      if (authSecret.trim()) payload.auth_secret = authSecret.trim();
      const res = await vectraFetch<MintTokenResponse>("/api/auth/token", {
        method: "POST", includeTenant: false, json: payload,
      });
      window.localStorage.setItem(VECTRA_AUTH_TOKEN_KEY, res.access_token);
      setStoredToken(res.access_token);
      setAuthSecret("");
      onTokenChange(true);
      onTriggerToast(`Signed Bearer token active for ${res.user_id}@${res.org_id} (${res.auth_mode})`);
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to mint signed Bearer token");
      setErrorMsg(msg);
      onTriggerToast(`Auth token mint failed: ${msg}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearToken = () => {
    try { window.localStorage.removeItem(VECTRA_AUTH_TOKEN_KEY); } catch { /* ignore */ }
    setStoredToken("");
    setErrorMsg(null);
    onTokenChange(false);
    onTriggerToast("Cleared Bearer token — reverted to Dev Mode");
  };

  return (
    <div id="auth-session-modal" className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-[#101722] border border-sky-500/40 rounded-lg shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 bg-[#0D131F]">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">Tenant Auth Session (HMAC-SHA256)</h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1 rounded bg-slate-800/80"><X className="w-3.5 h-3.5" /></button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="rounded-md bg-[#090D14] border border-slate-800 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-slate-400">Active Tenant</span>
              <span className="font-mono text-sky-300 font-semibold">{DEFAULT_TENANT_USER_ID}@{DEFAULT_TENANT_ORG_ID}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-slate-400">Bearer Status</span>
              {activeToken ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Signed Token Active</span>
                </span>
              ) : (
                <span className="text-[11px] text-amber-300 font-medium">Dev Mode (No Token)</span>
              )}
            </div>
            {activeToken && (
              <div className="pt-1 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span>Stored Token</span>
                <span className="text-slate-300">{maskToken(activeToken)}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleMintToken} className="space-y-3">
            <div>
              <label htmlFor="auth-session-secret-input" className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                VECTRA_AUTH_SECRET (Optional in dev; required in strict mode)
              </label>
              <input
                id="auth-session-secret-input" type="password" autoComplete="off"
                value={authSecret} onChange={(e) => setAuthSecret(e.target.value)}
                placeholder="Leave blank in dev mode or paste strict secret…"
                className="w-full bg-[#090D14] border border-slate-700 focus:border-emerald-400 rounded px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="auth-session-ttl-select" className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Token Lifetime</label>
              <select
                id="auth-session-ttl-select" value={ttlSeconds} onChange={(e) => setTtlSeconds(Number(e.target.value))}
                className="w-full bg-[#090D14] border border-slate-700 rounded px-2.5 py-1.5 text-xs font-mono text-slate-100"
              >
                <option value={3600}>1 Hour (3,600s)</option>
                <option value={86400}>24 Hours (86,400s)</option>
                <option value={604800}>7 Days (604,800s)</option>
              </select>
            </div>
            {errorMsg && (
              <div className="rounded bg-rose-950/50 border border-rose-500/40 px-2.5 py-1.5 text-[11px] text-rose-200">{errorMsg}</div>
            )}
            <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-800">
              <button
                id="clear-auth-token-btn" type="button" disabled={!activeToken || submitting} onClick={handleClearToken}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Token (Dev Mode)</span>
              </button>
              <button
                id="mint-auth-token-btn" type="submit" disabled={submitting}
                className="px-3.5 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs font-mono uppercase tracking-wider transition"
              >
                {submitting ? "Minting..." : "Mint Signed Token"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default AuthSessionModal;
