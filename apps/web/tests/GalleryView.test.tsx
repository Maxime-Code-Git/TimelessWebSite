import { describe, expect, test, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router";
import { GalleryView, packRows, type GalleryMedia } from "../app/routes/GalleryView";

vi.mock("~/components/layout/Header", () => ({ Header: () => null }));
vi.mock("~/components/layout/Footer", () => ({ Footer: () => null }));


describe("packRows layout logic", () => {
  const p = (id: string): GalleryMedia => ({ id, type: "photo", mime_type: "image/jpeg", width: 800, height: 1200, visibility: "maries", poster_revision: null }); // Portrait (1 unit)
  const l = (id: string): GalleryMedia => ({ id, type: "photo", mime_type: "image/jpeg", width: 1200, height: 800, visibility: "maries", poster_revision: null }); // Landscape (2 units)

  test("1. répartition sans trou: portrait, portrait, portrait, paysage", () => {
    const photos = [p("1"), p("2"), p("3"), l("4")];
    const rows = packRows(photos);
    expect(rows.length).toBe(2);
    expect(rows[0].units).toBe(3);
    expect(rows[0].photos).toHaveLength(3);
    expect(rows[1].units).toBe(2);
    expect(rows[1].photos).toHaveLength(1);
  });

  test("2. rangée incomplète portrait + paysage occupant trois unités", () => {
    const photos = [p("1"), l("2")];
    const rows = packRows(photos);
    expect(rows.length).toBe(1);
    expect(rows[0].units).toBe(3);
    expect(rows[0].photos).toHaveLength(2);
  });

  test("3. dernier paysage seul", () => {
    const photos = [l("1")];
    const rows = packRows(photos);
    expect(rows.length).toBe(1);
    expect(rows[0].units).toBe(2);
    expect(rows[0].photos).toHaveLength(1);
    expect(rows[0].isSinglePortrait).toBe(false);
  });

  test("4. dernier portrait seul", () => {
    const photos = [p("1")];
    const rows = packRows(photos);
    expect(rows.length).toBe(1);
    expect(rows[0].units).toBe(1);
    expect(rows[0].photos).toHaveLength(1);
    expect(rows[0].isSinglePortrait).toBe(true);
  });
});

describe("Lightbox interactions", () => {
  const p = (id: string): GalleryMedia => ({ id, type: "photo", mime_type: "image/jpeg", width: 800, height: 1200, visibility: "maries", poster_revision: null });

  const galleryProps = {
    public_id: "test",
    bride_names: "A & B",
    wedding_date: "2026",
    location: null,
    intro_fr: null,
    intro_en: null,
    signature_fr: null,
    signature_en: null,
    cover_image_id: null,
  };

  test("5. apparition du statut de chargement à l’ouverture", () => {
    render(<MemoryRouter><GalleryView lang="fr" gallery={galleryProps} media={[p("1")]} /></MemoryRouter>);
    const photoBtn = screen.getByRole("button", { name: "Photo de A & B" });
    fireEvent.click(photoBtn);
    expect(screen.getByRole("status")).toHaveTextContent("Chargement de l’image…");
  });

  test("6. disparition du statut après load", () => {
    render(<MemoryRouter><GalleryView lang="fr" gallery={galleryProps} media={[p("1")]} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Photo de A & B" }));
    const img = screen.getByTestId("lightbox-full-image");
    fireEvent.load(img);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  test("7. affichage du message après error", () => {
    render(<MemoryRouter><GalleryView lang="fr" gallery={galleryProps} media={[p("1")]} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Photo de A & B" }));
    const img = screen.getByTestId("lightbox-full-image");
    fireEvent.error(img);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Impossible de charger l’image.");
  });

  test("8. traductions EN", () => {
    render(<MemoryRouter><GalleryView lang="en" gallery={galleryProps} media={[p("1")]} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Photo of A & B" }));
    expect(screen.getByRole("status")).toHaveTextContent("Loading image…");
    const img = screen.getByTestId("lightbox-full-image");
    fireEvent.error(img);
    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load the image.");
  });
});

describe("Responsive image optimization", () => {
  const p = (id: string): GalleryMedia => ({ id, type: "photo", mime_type: "image/jpeg", width: 800, height: 1200, visibility: "maries", poster_revision: null });

  const galleryProps = {
    public_id: "test",
    bride_names: "A & B",
    wedding_date: "2026",
    location: null,
    intro_fr: null,
    intro_en: null,
    signature_fr: null,
    signature_en: null,
    cover_image_id: "cover123",
  };

  test("grid images only use 480 and 960 WebP", () => {
    const { container } = render(<MemoryRouter><GalleryView lang="fr" gallery={galleryProps} media={[p("media1")]} /></MemoryRouter>);
    const picture = container.querySelector('[data-testid="gallery-photo"] picture');
    expect(picture).not.toBeNull();

    // Check that we don't use 1440w or 1920w in srcset
    const source = picture!.querySelector('source');
    expect(source?.getAttribute("srcSet")).toContain("width=480");
    expect(source?.getAttribute("srcSet")).toContain("width=960");
    expect(source?.getAttribute("srcSet")).not.toContain("width=1440");
    expect(source?.getAttribute("srcSet")).not.toContain("width=1920");
    expect(source?.getAttribute("type")).toBe("image/webp");
  });

  test("lightbox only uses up to 1920px", () => {
    render(<MemoryRouter><GalleryView lang="fr" gallery={galleryProps} media={[p("media1")]} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Photo de A & B" }));

    const img = screen.getByTestId("lightbox-full-image");
    expect(img.getAttribute("srcSet")).toContain("width=960");
    expect(img.getAttribute("srcSet")).toContain("width=1920");
    expect(img.getAttribute("srcSet")).not.toContain("width=1440");
  });
});

describe("Favoris et navigation tactile", () => {
  const guestId = "71c5d1d1-1b7c-4bd0-9e45-61403331cf72";
  const secondId = "81c5d1d1-1b7c-4bd0-9e45-61403331cf73";
  const gallery = { public_id: "favorites-test", bride_names: "A & B", wedding_date: "2026-03-04",
    location: null, intro_fr: null, intro_en: null, signature_fr: null, signature_en: null, cover_image_id: null };
  const photos: GalleryMedia[] = [guestId, secondId].map(id => ({
    id, type: "photo", width: 800, height: 1200, visibility: "invites",
    mime_type: "image/jpeg", poster_revision: null,
  }));
  function view(accessLevel: "invites" | "maries" = "invites") {
    return render(<MemoryRouter><GalleryView lang="fr" gallery={gallery} media={photos} accessLevel={accessLevel} /></MemoryRouter>);
  }

  test("l’invité et les mariés ont des favoris séparés, même sur le même navigateur", () => {
    localStorage.clear();
    const guest = view();
    fireEvent.click(screen.getAllByRole("button", { name: "Ajouter aux favoris" })[0]);
    expect(screen.getByRole("button", { name: "Retirer des favoris" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Toutes les photos" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Favoris$/ })).toBeVisible();
    guest.unmount();
    const couple = view("maries");
    expect(screen.queryByRole("button", { name: "Retirer des favoris" })).not.toBeInTheDocument();
    couple.unmount();
    view();
    expect(screen.getByRole("button", { name: "Retirer des favoris" })).toBeVisible();
    localStorage.clear();
  });

  test("la sélection autorisée est retrouvée après rechargement et seule elle part dans le ZIP", async () => {
    localStorage.setItem("sempra:favorites:v1:favorites-test:invites", JSON.stringify([secondId]));
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ photos: [photos[1]] })));
    try {
      view();
      fireEvent.click(screen.getByRole("button", { name: /^Favoris$/ }));
      expect(await screen.findByRole("button", { name: "Télécharger les favoris (ZIP)" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Favoris (1)" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getAllByTestId("gallery-photo")).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Télécharger les favoris (ZIP)" }).closest("form"))
        .toHaveAttribute("action", "/api/gallery/favorites-test/download");
      expect(fetch).toHaveBeenCalledWith("/api/gallery/favorites-test/photos", expect.objectContaining({ method: "POST" }));
      fireEvent.click(screen.getByRole("button", { name: "Toutes les photos" }));
      expect(screen.getAllByTestId("gallery-photo")).toHaveLength(2);
      expect(screen.getByRole("button", { name: /^Favoris$/ })).toBeVisible();
    } finally { fetch.mockRestore(); localStorage.clear(); }
  });

  test("le balayage horizontal navigue ; un mouvement vertical ne change pas la photo", () => {
    view();
    fireEvent.click(screen.getAllByRole("button", { name: "Photo de A & B" })[0]);
    const dialog = screen.getByRole("dialog");
    const img = within(dialog).getByTestId("lightbox-full-image");
    const pos = (clientX: number, clientY: number) => ({ identifier: 1, clientX, clientY });
    fireEvent.touchStart(img, { touches: [pos(110, 30)] });
    fireEvent.touchEnd(img, { touches: [], changedTouches: [pos(100, 110)] });
    expect(img).toHaveAttribute("src", expect.stringContaining(guestId));
    fireEvent.touchStart(img, { touches: [pos(110, 30)] });
    fireEvent.touchEnd(img, { touches: [], changedTouches: [pos(40, 35)] });
    expect(screen.getByTestId("lightbox-full-image")).toHaveAttribute("src", expect.stringContaining(secondId));
  });
});
