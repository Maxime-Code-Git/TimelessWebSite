import { useState, useMemo, useEffect, useRef } from "react";
import { useRouteLoaderData } from "react-router";
import type { SiteContent } from "~/lib/site-content.server";
import { Header } from "~/components/layout/Header";
import { Footer } from "~/components/layout/Footer";
import type { Lang } from "~/lib/i18n";
import { getStrings } from "~/lib/i18n";
import { getCanonicalVideoUrl } from "~/lib/video";
import type { PublicPortfolio, PublicPortfolioPhoto } from "~/lib/portfolio-content.server";
import styles from "./portfolio.module.css";
import { usePhotoSwipe } from "~/components/usePhotoSwipe";

interface PortfolioPageProps {
  lang: Lang;
  portfolio: PublicPortfolio;
}

export function getVideoEmbedUrl(video: { provider: "youtube" | "vimeo", videoId: string } | null): string | null {
  if (!video) return null;
  if (video.provider === "youtube") return `https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1`;
  if (video.provider === "vimeo") return `https://player.vimeo.com/video/${video.videoId}?autoplay=1&dnt=1`;
  return null;
}

export function getPublicPhotoUrl(
  photo: PublicPortfolioPhoto,
  preferredVariant: "480p" | "960p" | "1440p" | "1920p" = "960p"
): string {
  const preferred = photo.variants.find(variant => variant.name === preferredVariant);
  const fallback = photo.variants.at(-1) ?? photo.variants[0];
  const variant = preferred ?? fallback;
  const v = photo.version ? `?v=${photo.version}` : "";
  return "/portfolio/media/" + photo.id + "/" + variant.name + v;
}

export function getPublicPhotoSrcSet(photo: PublicPortfolioPhoto): string {
  const v = photo.version ? `?v=${photo.version}` : "";
  return photo.variants
    .map(variant => "/portfolio/media/" + photo.id + "/" + variant.name + v + " " + variant.width + "w")
    .join(", ");
}

export function PortfolioPage({ lang, portfolio }: PortfolioPageProps) {
  const rootData = useRouteLoaderData("root") as { siteContent: SiteContent };
  const legalUI = rootData.siteContent.legalUI;
  const t = getStrings(lang).portfolio;
  const [activeFilter, setActiveFilter] = useState("all");
  const alternateLangHref = lang === "fr" ? "/en/portfolio" : "/fr/portfolio";

  const filters = [
    { key: "all", label: t.filterAll },
    ...portfolio.categories.map(cat => ({
      key: cat.slug,
      label: cat.name[lang]
    }))
  ];

  const visiblePhotos = useMemo(() => {
    return portfolio.photos.filter(photo => (
      activeFilter === "all" || photo.categorySlug === activeFilter
    ));
  }, [portfolio.photos, activeFilter]);

  const hasVideo = portfolio.video !== null;
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const photoTrigger = useRef<HTMLButtonElement>(null);
  const activeIndex = visiblePhotos.findIndex(photo => photo.id === activePhotoId);
  const activePhoto = activeIndex < 0 ? undefined : visiblePhotos[activeIndex];
  const photoIsOpen = activePhoto !== undefined;
  const isFr = lang === "fr";
  const viewerLabel = isFr ? "Visionneuse du portfolio" : "Portfolio photo viewer";
  const movePhoto = (direction: -1 | 1) => {
    const next = visiblePhotos[activeIndex + direction];
    if (activeIndex >= 0 && next) setActivePhotoId(next.id);
  };
  const swipeHandlers = usePhotoSwipe(movePhoto, photoIsOpen);
  useEffect(() => {
    const modal = dialog.current;
    if (!photoIsOpen || !modal) return;
    modal.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (modal.open) modal.close();
      document.body.style.overflow = previousOverflow;
      photoTrigger.current?.focus();
    };
  }, [photoIsOpen]);


  return (
    <>
      <Header lang={lang} alternateLangHref={alternateLangHref} />

      <main id="main-content">
        <section className={styles.titleSection}>
          <div className={styles.titleDivider} />
          <h1 className={styles.title}>{t.title}</h1>
          <p className={styles.subtitle}>{t.subtitle}</p>
          {hasVideo && (
            <div className={styles.tabs}>
              <a href={lang === "fr" ? "#galerie-photo" : "#photo-gallery"} className={styles.tabBtn + " " + styles.active}>
                {t.tabPhoto}
              </a>
              <a href={lang === "fr" ? "#galerie-video" : "#video-gallery"} className={styles.tabBtn}>
                {t.tabVideo}
              </a>
            </div>
          )}
        </section>

        <section className={styles.filtersSection} aria-label={lang === "fr" ? "Filtrer les photos" : "Filter photos"}>
          <div className={styles.filters}>
            {filters.map(filter => (
              <button
                type="button"
                key={filter.key}
                onClick={() => { setActivePhotoId(null); setActiveFilter(filter.key); }}
                className={styles.filterBtn + " " + (activeFilter === filter.key ? styles.active : "")}
                aria-pressed={activeFilter === filter.key}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </section>

        <section id={lang === "fr" ? "galerie-photo" : "photo-gallery"} className={styles.photoSection}>
          <div className={styles.photoInner}>
            {visiblePhotos.length === 0 ? (
              <p className={styles.emptyState}>
                {lang === "fr" ? "Notre portfolio sera bientôt disponible." : "Our portfolio will be available soon."}
              </p>
            ) : (
              <div className={styles.photoGrid}>
                {visiblePhotos.map((photo, index) => {
                  const landscape = photo.width >= photo.height;
                  return (
                    <article
                      key={photo.id}
                      className={styles.photoWrap + " " + (landscape ? styles.span2 : styles.span1)}
                    >
                      <button
                        className={styles.photoOpen}
                        type="button"
                        aria-label={`${isFr ? "Agrandir la photo" : "Enlarge photo"} : ${photo.alt[lang] || (index + 1)}`}
                        onClick={event => {
                          photoTrigger.current = event.currentTarget;
                          setActivePhotoId(photo.id);
                        }}
                      >
                      <img
                        src={getPublicPhotoUrl(photo)}
                        srcSet={getPublicPhotoSrcSet(photo)}
                        sizes={landscape ? "(max-width: 720px) 100vw, 1080px" : "(max-width: 720px) 100vw, 526px"}
                        width={photo.width}
                        height={photo.height}
                        alt={photo.alt[lang] || ""}
                        className={styles.photoImage}
                        loading={index === 0 ? "eager" : "lazy"}
                        fetchPriority={index === 0 ? "high" : "auto"}
                        decoding="async"
                      />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {hasVideo && portfolio.video && (
          <section id={lang === "fr" ? "galerie-video" : "video-gallery"} className={styles.videoSection}>
            <p className={styles.videoEyebrow}>{t.videoEyebrow}</p>
            <h2 className={styles.videoTitle}>{t.videoTitle}</h2>
            <div className={styles.videoList}>
              <div className={styles.videoPlayerWrap}>
                {!videoPlaying ? (
                  <>
                    {portfolio.video.cover ? (
                      <picture className={styles.videoCoverPicture}>
                        <source
                          type="image/avif"
                          srcSet={portfolio.video.cover.variants.map(v => `/portfolio/video-cover/${portfolio.video!.cover!.imageId}/${v.name}/avif ${v.width}w`).join(', ')}
                          sizes="(max-width: 720px) 100vw, 1080px"
                        />
                        <source
                          type="image/webp"
                          srcSet={portfolio.video.cover.variants.map(v => `/portfolio/video-cover/${portfolio.video!.cover!.imageId}/${v.name}/webp ${v.width}w`).join(', ')}
                          sizes="(max-width: 720px) 100vw, 1080px"
                        />
                        <img
                          src={`/portfolio/video-cover/${portfolio.video.cover.imageId}/960p/webp`}
                          srcSet={portfolio.video.cover.variants.map(v => `/portfolio/video-cover/${portfolio.video!.cover!.imageId}/${v.name}/webp ${v.width}w`).join(', ')}
                          sizes="(max-width: 720px) 100vw, 1080px"
                          width={portfolio.video.cover.width || 1920}
                          height={portfolio.video.cover.height || 1080}
                          alt=""
                          className={styles.videoCoverImage}
                          loading="lazy"
                        />
                      </picture>
                    ) : (
                      <div className={styles.videoPoster}>
                      </div>
                    )}
                    <div className={styles.videoConsentOverlay}>
                      <p>
                        {legalUI.videoConsentMessage[lang].replace("{provider}", portfolio.video.provider === "youtube" ? "YouTube" : "Vimeo")}
                        <br />
                        <a href={lang === "fr" ? "/fr/cookies" : "/en/cookies"} target="_blank" rel="noopener noreferrer">
                          {legalUI.videoConsentCookieLink[lang]}
                        </a>
                      </p>
                      <button
                        type="button"
                        className={styles.videoPlayBtn}
                        onClick={() => setVideoPlaying(true)}
                        aria-label={legalUI.videoConsentLoadButton[lang].replace("{provider}", portfolio.video.provider === "youtube" ? "YouTube" : "Vimeo")}
                      >
                        {legalUI.videoConsentLoadButton[lang].replace("{provider}", portfolio.video.provider === "youtube" ? "YouTube" : "Vimeo")}
                      </button>
                    </div>
                  </>
                ) : (
                  <iframe
                    src={getVideoEmbedUrl(portfolio.video)!}
                    className={styles.videoIframe}
                    frameBorder="0"
                    title={lang === "fr" ? "Vidéo de présentation" : "Presentation video"}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                    allowFullScreen
                  ></iframe>
                )}
              </div>
              {videoPlaying && (
                <div className={styles.videoFallback}>
                  <button type="button" className={`${styles.videoPlayBtn} ${styles.videoCloseBtn}`} onClick={() => setVideoPlaying(false)}>
                    {legalUI.videoConsentUnloadButton[lang]}
                  </button>
                  <a href={getCanonicalVideoUrl(portfolio.video)} target="_blank" rel="noopener noreferrer" className={styles.videoFallbackLink}>
                    {lang === "fr" ? `Ouvrir la vidéo sur ${portfolio.video.provider === "youtube" ? "YouTube" : "Vimeo"}` : `Open video on ${portfolio.video.provider === "youtube" ? "YouTube" : "Vimeo"}`}
                  </a>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {activePhoto && (
        <dialog
          className={styles.photoDialog}
          ref={dialog}
          aria-label={viewerLabel}
          onCancel={event => { event.preventDefault(); setActivePhotoId(null); }}
          onClick={event => { if (event.target === event.currentTarget) setActivePhotoId(null); }}
          onKeyDown={event => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              movePhoto(event.key === "ArrowLeft" ? -1 : 1);
            }
          }}
        >
          <div className={styles.photoDialogContent} {...swipeHandlers}>
            <button type="button" className={styles.photoClose} onClick={() => setActivePhotoId(null)}
              aria-label={isFr ? "Fermer" : "Close"}>×</button>
            {activeIndex > 0 && (
              <button type="button" className={styles.photoPrev} onClick={() => movePhoto(-1)}
                aria-label={isFr ? "Précédent" : "Previous"}>‹</button>
            )}
            <img key={activePhoto.id} src={getPublicPhotoUrl(activePhoto, "1920p")}
              srcSet={getPublicPhotoSrcSet(activePhoto)} sizes="90vw" alt={activePhoto.alt[lang] || ""} />
            {activeIndex < visiblePhotos.length - 1 && (
              <button type="button" className={styles.photoNext} onClick={() => movePhoto(1)}
                aria-label={isFr ? "Suivant" : "Next"}>›</button>
            )}
          </div>
        </dialog>
      )}

      <Footer lang={lang} />
    </>
  );
}
