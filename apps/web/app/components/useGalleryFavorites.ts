import { useCallback, useEffect, useState } from "react";
import { MAX_GALLERY_FAVORITES, parseFavoriteIds } from "~/lib/gallery-favorites";

export function useGalleryFavorites(key: string) {
  const [stored, setStored] = useState<{ key: string; ids: string[] }>();
  useEffect(() => {
    let ids: string[] = [];
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(value)) ids = parseFavoriteIds(value.filter(id => typeof id === "string").slice(0, MAX_GALLERY_FAVORITES).join(",")) ?? [];
    } catch { /* The gallery still works with in-memory favorites. */ }
    setStored({ key, ids });
  }, [key]);
  useEffect(() => {
    if (stored?.key !== key) return;
    try { localStorage.setItem(key, JSON.stringify(stored.ids)); } catch { /* Storage is optional. */ }
  }, [key, stored]);

  const toggle = useCallback((id: string) => {
    setStored(current => {
      const ids = current?.key === key ? current.ids : [];
      if (ids.includes(id)) return { key, ids: ids.filter(value => value !== id) };
      if (ids.length >= MAX_GALLERY_FAVORITES) return current;
      return { key, ids: [...ids, id] };
    });
  }, [key]);

  return { ids: stored?.key === key ? stored.ids : [], ready: stored?.key === key, toggle };
}
