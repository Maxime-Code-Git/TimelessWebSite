import { Header } from "~/components/layout/Header";
import { Footer } from "~/components/layout/Footer";
import type { Lang } from "~/lib/i18n";
import { formatEuropeanDate } from "~/lib/date";
import styles from "./gallery.module.css";
import { useState, useCallback, useEffect } from "react";
import { usePhotoSwipe } from "~/components/usePhotoSwipe";
import { useGalleryFavorites } from "~/components/useGalleryFavorites";
import { favoriteStorageKey, MAX_GALLERY_FAVORITES } from "~/lib/gallery-favorites";

export interface GalleryMedia {
  id: string;
  type: "photo" | "video";
  mime_type: string;
  visibility: "invites" | "maries";
  width: number | null;
  height: number | null;
  poster_revision: string | null;
  has_video_preview?: boolean;
}

export function packRows(photos: GalleryMedia[]) {
  const rows: { photos: GalleryMedia[], units: number, isSinglePortrait: boolean }[] = [];
  let currentRow: GalleryMedia[] = [];
  let currentUnits = 0;

  for (const photo of photos) {
    const isLandscape = photo.width && photo.height && photo.width > photo.height;
    const units = isLandscape ? 2 : 1;

    if (currentUnits + units > 4) {
      rows.push({
        photos: currentRow,
        units: currentUnits,
        isSinglePortrait: currentUnits === 1 && currentRow.length === 1 && !(currentRow[0].width && currentRow[0].height && currentRow[0].width > currentRow[0].height)
      });
      currentRow = [photo];
      currentUnits = units;
    } else {
      currentRow.push(photo);
      currentUnits += units;
    }
  }

  if (currentRow.length > 0) {
    rows.push({
      photos: currentRow,
      units: currentUnits,
      isSinglePortrait: currentUnits === 1 && currentRow.length === 1 && !(currentRow[0].width && currentRow[0].height && currentRow[0].width > currentRow[0].height)
    });
  }

  return rows;
}

interface GalleryViewProps {
  lang: Lang;
  gallery: {
    public_id: string;
    bride_names: string;
    wedding_date: string;
    location: string | null;
    intro_fr: string | null;
    intro_en: string | null;
    signature_fr: string | null;
    signature_en: string | null;
    cover_image_id: string | null;
  };
  media: GalleryMedia[];
  accessLevel?: "invites" | "maries";
  favoriteCsrf?: string;
}

export function GalleryView({ lang, gallery, media, accessLevel = "invites", favoriteCsrf }: GalleryViewProps) {
  const isFr = lang === "fr";
  const t = {
    downloadAll: isFr ? "Tout télécharger (ZIP)" : "Download all (ZIP)",
    downloadPhotos: isFr ? "Photos uniquement" : "Photos only",
    downloadVideos: isFr ? "Vidéos uniquement" : "Videos only",
    photosTitle: isFr ? "La Galerie" : "The Gallery",
    videosTitle: isFr ? "Le Film" : "The Film",
    loadMore: isFr ? "Voir plus" : "View more",
    loading: isFr ? "Chargement..." : "Loading...",
    downloadNote: isFr ? "Les téléchargements peuvent prendre plusieurs minutes." : "Downloads may take several minutes.",
    downloadOriginal: isFr ? "Télécharger l'original" : "Download original",
    photosShown: (n: number) => isFr ? `${n} photos affichées` : `${n} photos shown`,
    photoOf: isFr ? "Photo de" : "Photo of",
    close: isFr ? "Fermer" : "Close",
    previous: isFr ? "Précédent" : "Previous",
    next: isFr ? "Suivant" : "Next",
    allPhotos: isFr ? "Toutes les photos" : "All photos",
    favorites: isFr ? "Favoris" : "Favorites",
    addFavorite: isFr ? "Ajouter aux favoris" : "Add to favorites",
    removeFavorite: isFr ? "Retirer des favoris" : "Remove from favorites",
    favoritesHint: isFr ? "Cliquez sur le cœur pour retrouver et télécharger vos photos préférées." : "Select the heart to find and download your favorite photos.",
    favoritesEmpty: isFr ? "Aucune photo favorite disponible." : "No favorite photos available.",
    favoritesError: isFr ? "Impossible de charger la sélection. Réessayez." : "Unable to load your selection. Please try again.",
    retryFavorites: isFr ? "Réessayer" : "Try again",
    downloadFavorites: isFr ? "Télécharger les favoris (ZIP)" : "Download favorites (ZIP)",
    lightboxLoadingMsg: isFr ? "Chargement de l’image…" : "Loading image…",
    lightboxErrorMsg: isFr ? "Impossible de charger l’image." : "Unable to load the image.",
  };

  const alternateLangHref = isFr ? `/en/gallery/${gallery.public_id}` : `/fr/galerie/${gallery.public_id}`;
  const intro = isFr ? gallery.intro_fr : gallery.intro_en;
  const signature = isFr ? gallery.signature_fr : gallery.signature_en;

  const initialPhotos = media.filter(m => m.type === "photo");
  const videos = media.filter(m => m.type === "video");

  const [photos, setPhotos] = useState<GalleryMedia[]>(initialPhotos);
  const [hasMore, setHasMore] = useState(initialPhotos.length === 24);
  const [loading, setLoading] = useState(false);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [showFavorites, setShowFavorites] = useState(false);
  const [selection, setSelection] = useState<{ key: string; photos: GalleryMedia[] }>();
  const [selectionError, setSelectionError] = useState("");
  const [retrySelection, setRetrySelection] = useState(0);
  const { ids: favoriteIds, ready: favoritesReady, toggle: toggleFavorite } =
    useGalleryFavorites(favoriteStorageKey(gallery.public_id, accessLevel));
  const favoriteSelection = favoriteIds.join(",");
  const selectionKey = favoriteSelection + ":" + retrySelection;
  const favoriteSet = new Set(favoriteIds);
  const resolvedFavorites = selection?.key === selectionKey ? selection.photos : null;
  const visiblePhotos = showFavorites ? resolvedFavorites ?? [] : photos;
  const currentIndex = activePhotoId === null ? -1 : visiblePhotos.findIndex(p => p.id === activePhotoId);
  const lightboxIndex = currentIndex === -1 ? null : currentIndex;

  useEffect(() => {
    if (!showFavorites || !favoriteSelection) return;
    const controller = new AbortController();
    fetch(`/api/gallery/${gallery.public_id}/photos`, {
      method: "POST",
      body: new URLSearchParams({ ids: favoriteSelection }),
      signal: controller.signal,
    }).then(async res => {
      if (!res.ok) throw new Error("Selection unavailable");
      const data = await res.json() as { photos: GalleryMedia[] };
      if (!controller.signal.aborted) setSelection({ key: selectionKey, photos: data.photos });
    }).catch(() => {
      if (!controller.signal.aborted) setSelectionError(selectionKey);
    });
    return () => controller.abort();
  }, [favoriteSelection, gallery.public_id, selectionKey, showFavorites]);
  const [lightboxLoading, setLightboxLoading] = useState(true);
  const [lightboxError, setLightboxError] = useState(false);

  const fetchMorePhotos = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/gallery/${gallery.public_id}/photos?skip=${photos.length}`);
      if (res.ok) {
        const data = await res.json();
        const newPhotos = data.photos as GalleryMedia[];
        setPhotos(prev => {
          const existingIds = new Set(prev.map(p => p.id));
          const deduped = newPhotos.filter(p => !existingIds.has(p.id));
          return [...prev, ...deduped];
        });
        setHasMore(data.hasMore as boolean);
      }
    } catch (e) {
      console.error("Failed to load more photos", e);
    } finally {
      setLoading(false);
    }
  }, [loading, hasMore, gallery.public_id, photos.length]);

  const changeLightboxIndex = (newIndex: number | null) => {
    setActivePhotoId(newIndex === null ? null : visiblePhotos[newIndex]?.id ?? null);
    setLightboxLoading(true);
    setLightboxError(false);
  };

  const movePhoto = (direction: -1 | 1) => {
    if (lightboxIndex === null) return;
    const next = lightboxIndex + direction;
    if (next >= 0 && next < visiblePhotos.length) changeLightboxIndex(next);
  };
  const swipeHandlers = usePhotoSwipe(movePhoto, lightboxIndex !== null);

  // The keyboard, arrows and touch all navigate the same visible list.
  useEffect(() => {
    if (lightboxIndex === null) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActivePhotoId(null);
      const shift = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
      const next = visiblePhotos[lightboxIndex + shift];
      if (shift && next) {
        setActivePhotoId(next.id);
        setLightboxLoading(true);
        setLightboxError(false);
      }
    };
    document.addEventListener("keydown", handler);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = previousOverflow;
    };
  }, [lightboxIndex, visiblePhotos]);

  function changePhotoFilter(favorites: boolean) {
    setShowFavorites(favorites);
    setActivePhotoId(null);
  }

  function favoriteButton(photoId: string, lightbox = false) {
    const active = favoriteSet.has(photoId);
    return (
      <button
        type="button"
        className={lightbox ? styles.lightboxFavorite : styles.favoriteButton}
        aria-label={active ? t.removeFavorite : t.addFavorite}
        aria-pressed={active}
        disabled={!favoritesReady || (!active && favoriteIds.length >= MAX_GALLERY_FAVORITES)}
        onClick={() => toggleFavorite(photoId)}
      >
        <span aria-hidden="true">{active ? "♥" : "♡"}</span>
      </button>
    );
  }

  const mediaUrl = (id: string) => `/api/gallery/${gallery.public_id}/media/${id}`;

  const coverUrl = gallery.cover_image_id
    ? mediaUrl(gallery.cover_image_id)
    : "/media/home/hero/hero-2/desktop/webp";

  const rows = packRows(visiblePhotos);

  return (
    <div className={styles.container} data-testid="gallery-view">
      <Header lang={lang} alternateLangHref={alternateLangHref} />

      <section className={styles.hero}>
        <div className={styles.heroBg}>
          <picture>
            <source srcSet={gallery.cover_image_id ? `${mediaUrl(gallery.cover_image_id)}?width=1920&format=webp` : coverUrl} type="image/webp" />
            <img
              src={gallery.cover_image_id ? `${mediaUrl(gallery.cover_image_id)}?width=1920&format=webp` : coverUrl}
              alt="Cover"
              className={styles.heroImage}
              data-testid="gallery-cover"
              data-media-id={gallery.cover_image_id ?? undefined}
            />
          </picture>
          <div className={styles.heroOverlay} />
        </div>
        <div className={styles.heroContent}>
          <p className={styles.heroSubtitle}>{gallery.location || (isFr ? "Mariage" : "Wedding")}</p>
          <h1 className={styles.heroTitle}>{gallery.bride_names}</h1>
          <p className={styles.heroDate}>{formatEuropeanDate(gallery.wedding_date, lang)}</p>
        </div>
      </section>

      {intro && (
        <section className={`${styles.shortcutsSection} ${styles.introSection}`}>
          <p className={styles.introText}>{intro}</p>
          {signature && <p className={styles.signatureText}>{signature}</p>}
        </section>
      )}

      <section className={styles.shortcutsSection}>
        <div className={styles.shortcutsWrapper}>
          <div className={styles.downloadsArea}>
            <div className={styles.downloadsList}>
              <a href={`/api/gallery/${gallery.public_id}/download?type=all`} className={styles.btnPrimary}>
                {t.downloadAll}
              </a>
              {photos.length > 0 && videos.length > 0 && (
                <>
                  <a href={`/api/gallery/${gallery.public_id}/download?type=photos`} className={styles.btnSecondary}>
                    {t.downloadPhotos}
                  </a>
                  <a href={`/api/gallery/${gallery.public_id}/download?type=videos`} className={styles.btnSecondary}>
                    {t.downloadVideos}
                  </a>
                </>
              )}
            </div>
            <p className={styles.downloadsNote}>{t.downloadNote}</p>
          </div>
        </div>
      </section>

      {videos.length > 0 && (
        <section className={styles.videoSection}>
          <div className={styles.videoWrapper}>
            <h2 className={`${styles.sectionTitle} ${styles.sectionTitleLight}`}>{t.videosTitle}</h2>
            <div className={styles.videoGrid}>
              {videos.map(v => (
                <div key={v.id} className={styles.videoCard} data-testid="gallery-video">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    className={styles.videoElement}
                    poster={v.poster_revision ? `${mediaUrl(v.id)}/poster?v=${v.poster_revision}` : undefined}
                  >
                    <source
                      src={v.has_video_preview ? `${mediaUrl(v.id)}?variant=preview` : mediaUrl(v.id)}
                      type={v.has_video_preview ? "video/mp4" : v.mime_type}
                    />
                  </video>
                  <a
                    href={`/api/gallery/${gallery.public_id}/download/original/${v.id}`}
                    download
                    className={styles.videoDownloadLink}
                  >
                    {t.downloadOriginal}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {photos.length > 0 && (
        <section className={styles.photoSection}>
          <div className={styles.photoWrapper}>
            <h2 className={styles.sectionTitle}>{t.photosTitle}</h2>
            <div className={styles.favoriteTools}>
              <div role="group" aria-label={isFr ? "Filtrer les photos" : "Filter photos"} className={styles.favoriteFilters}>
                <button type="button" aria-pressed={!showFavorites} onClick={() => changePhotoFilter(false)}>
                  {t.allPhotos}
                </button>
                <button type="button" aria-pressed={showFavorites} onClick={() => changePhotoFilter(true)}>
                  {t.favorites}{showFavorites ? ` (${resolvedFavorites?.length ?? favoriteIds.length})` : ""}
                </button>
              </div>
              <p>{t.favoritesHint}</p>
              {showFavorites && resolvedFavorites && resolvedFavorites.length > 0 && (
                <form action={`/api/gallery/${gallery.public_id}/download`} method="post">
                  <input type="hidden" name="ids" value={resolvedFavorites.map(photo => photo.id).join(",")} />
                  {favoriteCsrf && <input type="hidden" name="csrf" value={favoriteCsrf} />}
                  <button type="submit" className={styles.favoriteDownload}>{t.downloadFavorites}</button>
                </form>
              )}
              {showFavorites && (!favoriteSelection || resolvedFavorites?.length === 0) && <p role="status">{t.favoritesEmpty}</p>}
              {showFavorites && favoriteSelection && !resolvedFavorites && (
                selectionError === selectionKey
                  ? <div role="alert">{t.favoritesError} <button type="button" onClick={() => setRetrySelection(n => n + 1)}>{t.retryFavorites}</button></div>
                  : <p role="status">{t.loading}</p>
              )}
            </div>
            <div className={styles.photoGridList}>
              {rows.map((row, rowIdx) => {
                let rowClass = styles.photoRowUnits4;
                if (row.isSinglePortrait) rowClass = styles.photoRowSinglePortrait;
                else if (row.units === 1) rowClass = styles.photoRowUnits1;
                else if (row.units === 2) rowClass = styles.photoRowUnits2;
                else if (row.units === 3) rowClass = styles.photoRowUnits3;

                return (
                  <div key={rowIdx} className={`${styles.photoRow} ${rowClass}`} data-testid="gallery-photo-row">
                    {row.photos.map(p => {
                      const isLandscape = p.width && p.height && p.width > p.height;
                      const flatIndex = visiblePhotos.findIndex(photo => photo.id === p.id);
                      return (
                        <div key={p.id} className={`${styles.photoItem} ${isLandscape ? styles.photoItemLandscape : styles.photoItemPortrait}`} data-testid="gallery-photo">
                          <button
                            type="button"
                            className={styles.photoButton}
                            onClick={() => changeLightboxIndex(flatIndex)}
                            aria-label={`${t.photoOf} ${gallery.bride_names}`}
                          >
                            <picture>
                              <source
                                srcSet={`${mediaUrl(p.id)}?width=480&format=webp 480w, ${mediaUrl(p.id)}?width=960&format=webp 960w`}
                                sizes={
                                  row.isSinglePortrait ? "(max-width: 720px) calc(100vw - 32px), 600px" :
                                  row.units === 4 ? "(max-width: 720px) calc(100vw - 32px), 25vw" :
                                  row.units === 3 ? "(max-width: 720px) calc(100vw - 32px), 33vw" :
                                  row.units === 2 ? "(max-width: 720px) calc(100vw - 32px), 50vw" :
                                  "(max-width: 720px) calc(100vw - 32px), 25vw"
                                }
                                type="image/webp"
                              />
                              <img
                                src={`${mediaUrl(p.id)}?width=960&format=webp`}
                                loading="lazy"
                                decoding="async"
                                alt={`${t.photoOf} ${gallery.bride_names}`}
                                className={styles.photoImg}
                                width={p.width || undefined}
                                height={p.height || undefined}
                              />
                            </picture>
                          </button>
                          {favoriteButton(p.id)}
                          <a
                            href={`/api/gallery/${gallery.public_id}/download/original/${p.id}`}
                            className={styles.downloadIcon}
                            title={t.downloadOriginal}
                            download
                          >
                            ↓
                          </a>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {!showFavorites && hasMore && (
              <div className={styles.loadMoreArea}>
                <button onClick={fetchMorePhotos} className={styles.loadMoreBtn} disabled={loading}>
                  {loading ? t.loading : t.loadMore}
                </button>
              </div>
            )}

            {!showFavorites && <p className={styles.photoCount}>{t.photosShown(photos.length)}</p>}
          </div>
        </section>
      )}

      {/* Lightbox */}
      {lightboxIndex !== null && visiblePhotos[lightboxIndex] && (
        <div
          className={styles.lightboxOverlay}
          onClick={() => changeLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${t.photoOf} ${gallery.bride_names}`}
          aria-busy={lightboxLoading}
        >
          <div className={styles.lightboxContent} onClick={e => e.stopPropagation()} {...swipeHandlers}>
            <button
              className={styles.lightboxClose}
              onClick={() => changeLightboxIndex(null)}
              aria-label={t.close}
              type="button"
            >
              ✕
            </button>

            {lightboxIndex > 0 && (
              <button
                className={styles.lightboxPrev}
                onClick={() => movePhoto(-1)}
                aria-label={t.previous}
                type="button"
              >
                ‹
              </button>
            )}

            {lightboxLoading && !lightboxError && (
              <div className={styles.lightboxSpinner} role="status" aria-live="polite">
                {t.lightboxLoadingMsg}
              </div>
            )}

            {lightboxError && (
              <div className={styles.lightboxError} role="alert">
                {t.lightboxErrorMsg}
              </div>
            )}

            {!lightboxError && (
              <>
                <img
                  src={`${mediaUrl(visiblePhotos[lightboxIndex].id)}?width=960&format=webp`}
                  alt=""
                  aria-hidden="true"
                  className={styles.lightboxImagePreview}
                />
                <img
                  src={`${mediaUrl(visiblePhotos[lightboxIndex].id)}?width=1920&format=webp`}
                  srcSet={`${mediaUrl(visiblePhotos[lightboxIndex].id)}?width=960&format=webp 960w, ${mediaUrl(visiblePhotos[lightboxIndex].id)}?width=1920&format=webp 1920w`}
                  sizes="90vw"
                  alt={`${t.photoOf} ${gallery.bride_names}`}
                  className={`${styles.lightboxImageHd} ${lightboxLoading ? styles.lightboxImageHidden : ""}`}
                  data-testid="lightbox-full-image"
                  onLoad={() => setLightboxLoading(false)}
                  onError={() => {
                    setLightboxLoading(false);
                    setLightboxError(true);
                  }}
                />
              </>
            )}

            {lightboxIndex < visiblePhotos.length - 1 && (
              <button
                className={styles.lightboxNext}
                onClick={() => movePhoto(1)}
                aria-label={t.next}
                type="button"
              >
                ›
              </button>
            )}

            <a
              href={`/api/gallery/${gallery.public_id}/download/original/${visiblePhotos[lightboxIndex].id}`}
              download
              className={styles.lightboxDownload}
            >
              {t.downloadOriginal}
            </a>
            {favoriteButton(visiblePhotos[lightboxIndex].id, true)}
          </div>
        </div>
      )}

      <Footer lang={lang} />
    </div>
  );
}
