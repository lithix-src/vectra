"use client";

import React, { useCallback, useEffect, useState } from "react";

interface UseResizableWidthOptions {
  initialWidth: number;
  minWidth: number;
  maxWidth: number;
  storageKey?: string;
}

export function useResizableWidth({
  initialWidth,
  minWidth,
  maxWidth,
  storageKey,
}: UseResizableWidthOptions) {
  const [width, setWidth] = useState<number>(initialWidth);
  const [isResizing, setIsResizing] = useState<boolean>(false);

  const clampWidth = useCallback(
    (next: number) => Math.max(minWidth, Math.min(maxWidth, Math.round(next))),
    [minWidth, maxWidth]
  );

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    try {
      const saved = Number(window.localStorage.getItem(storageKey));
      if (Number.isFinite(saved) && saved >= minWidth && saved <= maxWidth) {
        setWidth(Math.round(saved));
      }
    } catch {
      /* Ignore restricted storage */
    }
  }, [storageKey, minWidth, maxWidth]);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(storageKey, String(width));
    } catch {
      /* Ignore restricted storage */
    }
  }, [storageKey, width]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startX = e.clientX;
      const startWidth = width;
      setIsResizing(true);

      const onMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        setWidth(clampWidth(startWidth + delta));
      };

      const onMouseUp = () => {
        setIsResizing(false);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [clampWidth, width]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setWidth((w) => clampWidth(w + 24));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setWidth((w) => clampWidth(w - 24));
      } else if (e.key === "Home") {
        e.preventDefault();
        setWidth(initialWidth);
      }
    },
    [clampWidth, initialWidth]
  );

  const resetWidth = useCallback(() => setWidth(initialWidth), [initialWidth]);

  useEffect(() => {
    if (!isResizing) return;
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
    };
  }, [isResizing]);

  return { width, setWidth, isResizing, handleMouseDown, handleKeyDown, resetWidth };
}
