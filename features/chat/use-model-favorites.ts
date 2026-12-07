"use client";

import { useEffect, useState } from "react";
import {
  defaultModelFavorites,
  readModelFavorites,
  saveModelFavorites,
} from "@/lib/adapters/local-model-favorites";

export function useModelFavorites() {
  const [favoriteIds, setFavoriteIds] = useState(defaultModelFavorites);
  const [favoritesReady, setReady] = useState(false);
  const [favoritesBlocked, setBlocked] = useState(false);
  const [favoritesError, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        setFavoriteIds(readModelFavorites());
      } catch {
        setBlocked(true);
        setError(
          "علاقه‌مندی‌های ذخیره‌شده قابل خواندن نیستند. تغییرات موقت‌اند و دادهٔ قبلی بازنویسی نمی‌شود.",
        );
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleFavorite(id: string) {
    if (!favoritesReady) return;
    const next = favoriteIds.includes(id)
      ? favoriteIds.filter((item) => item !== id)
      : [...favoriteIds, id];
    setFavoriteIds(next);
    if (favoritesBlocked) return;
    try {
      saveModelFavorites(next);
      setError("");
    } catch {
      setError(
        "ذخیرهٔ علاقه‌مندی‌ها ممکن نشد؛ تغییرات فعلاً فقط در همین نشست اعمال شده‌اند.",
      );
    }
  }

  function retryFavorites() {
    if (favoritesBlocked) return;
    try {
      saveModelFavorites(favoriteIds);
      setError("");
    } catch {
      setError(
        "ذخیره هنوز ممکن نیست؛ فضای مرورگر و مجوز ذخیره‌سازی را بررسی کنید.",
      );
    }
  }
  return {
    favoriteIds,
    favoritesReady,
    favoritesError,
    favoritesBlocked,
    toggleFavorite,
    retryFavorites,
  };
}
