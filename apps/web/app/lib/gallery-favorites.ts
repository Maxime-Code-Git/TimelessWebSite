export const MAX_GALLERY_FAVORITES = 1000;
const mediaId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function parseFavoriteIds(value: string): string[] | null {
  const ids = value.split(",");
  if (ids.length > MAX_GALLERY_FAVORITES || ids.some(id => !mediaId.test(id))) return null;
  return [...new Set(ids)];
}

export function favoriteStorageKey(publicId: string, accessLevel: "invites" | "maries") {
  return `sempra:favorites:v1:${publicId}:${accessLevel}`;
}
