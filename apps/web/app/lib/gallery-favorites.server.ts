import { GALLERY_PRIVATE_HEADERS, getGallerySession, requireGalleryAccess, verifyCsrfToken } from "./gallery-auth.server";
import { getGalleryDb } from "./gallery-db.server";
import { parseFavoriteIds } from "./gallery-favorites";
import { readStrictFormUrlEncoded, validateOrigin } from "./security.server";

export function favoriteError(message: string, status: number) {
  return new Response(message, { status, headers: GALLERY_PRIVATE_HEADERS });
}

export async function readFavoritePhotos(request: Request, publicId: string | undefined, nativeDownload = false) {
  if (!publicId) throw favoriteError("Bad Request", 400);
  if (request.method !== "POST") throw favoriteError("Method Not Allowed", 405);
  const sameOrigin = validateOrigin(request);
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  // A native POST from a no-referrer gallery can send an opaque Origin.
  // Never accept a foreign Origin; the signed gallery session's CSRF token
  // is mandatory when the browser suppresses the navigation Origin.
  const opaqueNavigation = nativeDownload && (origin === null || origin === "null")
    && (fetchSite === null || fetchSite === "same-origin");
  if (!sameOrigin && !opaqueNavigation) throw favoriteError("Forbidden", 403);
  const { gallery, accessLevel } = await requireGalleryAccess(request, publicId, undefined, true);
  let form: URLSearchParams;
  try {
    form = await readStrictFormUrlEncoded(request, 40_000);
  } catch (error) {
    throw favoriteError("Invalid selection", error instanceof Error && error.message === "Payload Too Large" ? 413 : 400);
  }
  if (!sameOrigin && !verifyCsrfToken(await getGallerySession(request), form.get("csrf"))) {
    throw favoriteError("Forbidden", 403);
  }
  const values = form.getAll("ids");
  const ids = values.length === 1 ? parseFavoriteIds(values[0]) : null;
  const unexpectedField = [...form.keys()].some(key => key !== "ids" && !(nativeDownload && key === "csrf"));
  if (!ids || unexpectedField || form.getAll("csrf").length > 1) throw favoriteError("Invalid selection", 400);

  const visibility = accessLevel === "maries" ? "visibility IN ('invites', 'maries')" : "visibility = 'invites'";
  const rows = getGalleryDb().prepare(
    `SELECT id, type, original_name, width, height, mime_type, poster_revision FROM gallery_media
      WHERE gallery_id = ? AND type = 'photo' AND ${visibility} AND id IN (${ids.map(() => "?").join(",")})`
  ).all(gallery.id as string, ...ids) as {
    id: string; type: "photo"; original_name: string; width: number | null;
    height: number | null; mime_type: string; poster_revision: string | null;
  }[];
  const byId = new Map(rows.map(row => [row.id, row]));
  return { gallery, ids, photos: ids.flatMap(id => {
    const photo = byId.get(id);
    return photo ? [photo] : [];
  }) };
}
