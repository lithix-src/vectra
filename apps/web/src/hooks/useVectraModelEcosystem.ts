"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getErrorMessage, vectraFetch } from "@/lib/apiClient";
import {
  applyModelPreset,
  detectActiveModelPreset,
  formatModelContextLabel,
  ModelPresetId,
  resolveSelectedModels,
  toggleModelSelection,
} from "@/lib/modelEcosystem";
import { ModelEcosystemProfile, ModelEcosystemResponse } from "@/types/vectra";

const STORAGE_KEY = "vectra_active_model_context";

interface RefreshPayload {
  execution_mode?: string;
  live_feeds_refreshed?: number;
  models?: ModelEcosystemProfile[];
}

export function useVectraModelEcosystem(triggerToast: (msg: string) => void) {
  const [modelEcosystem, setModelEcosystem] = useState<ModelEcosystemResponse | null>(null);
  const [activeModelContext, setActiveModelContext] = useState<string[]>([]);
  const [modelRefreshing, setModelRefreshing] = useState<boolean>(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setActiveModelContext(parsed.filter((v): v is string => typeof v === "string"));
        }
      }
    } catch {
      /* Ignore storage read errors */
    }
  }, []);

  const persistSelection = useCallback((nextIds: string[]) => {
    setActiveModelContext(nextIds);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextIds));
    } catch {
      /* Ignore storage write errors */
    }
  }, []);

  const fetchModelEcosystem = useCallback(async () => {
    try {
      const payload = await vectraFetch<ModelEcosystemResponse>("/api/models/ecosystem");
      setModelEcosystem(payload);
    } catch {
      /* Non-blocking on initial workspace load */
    }
  }, []);

  const allModels = useMemo(() => modelEcosystem?.all_models || [], [modelEcosystem]);
  const selectedModelProfiles = useMemo(
    () => resolveSelectedModels(activeModelContext, allModels),
    [activeModelContext, allModels]
  );
  const activeModelPreset = useMemo(
    () => detectActiveModelPreset(selectedModelProfiles, allModels),
    [selectedModelProfiles, allModels]
  );
  const modelContextLabel = useMemo(
    () => formatModelContextLabel(selectedModelProfiles, allModels),
    [selectedModelProfiles, allModels]
  );

  const handleSelectModelPreset = useCallback(
    (preset: ModelPresetId) => {
      const nextIds = applyModelPreset(preset, allModels);
      persistSelection(nextIds);
      const label =
        preset === "all"
          ? "All Models"
          : preset === "business_popular"
          ? "Popular Business Models (GPT, Claude, Gemini)"
          : "Top 3 OSS Models (#1 Qwen, #2 DeepSeek, #3 Llama)";
      triggerToast(`Model Context: ${label}`);
    },
    [allModels, persistSelection, triggerToast]
  );

  const handleToggleModelId = useCallback(
    (modelId: string) => {
      const nextIds = toggleModelSelection(activeModelContext, modelId);
      persistSelection(nextIds);
    },
    [activeModelContext, persistSelection]
  );

  const handleRefreshModelEcosystem = useCallback(
    async (allowLiveHttp = false) => {
      setModelRefreshing(true);
      try {
        const res = await vectraFetch<RefreshPayload>("/api/models/ecosystem/refresh", {
          method: "POST",
          json: { allow_live_http: allowLiveHttp },
        });
        await fetchModelEcosystem();
        triggerToast(
          res.live_feeds_refreshed
            ? `Refreshed ${res.live_feeds_refreshed} public model release feed(s)`
            : "Model Ecosystem catalog verified (Popular Business + Top 3 OSS)"
        );
      } catch (err) {
        triggerToast(`Failed to refresh model feeds: ${getErrorMessage(err)}`);
      } finally {
        setModelRefreshing(false);
      }
    },
    [fetchModelEcosystem, triggerToast]
  );

  return {
    modelEcosystem,
    activeModelContext,
    selectedModelProfiles,
    activeModelPreset,
    modelContextLabel,
    modelRefreshing,
    fetchModelEcosystem,
    handleSelectModelPreset,
    handleToggleModelId,
    handleRefreshModelEcosystem,
  };
}
