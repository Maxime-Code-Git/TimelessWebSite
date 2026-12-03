import { describe, expect, it } from "vitest";
import { swipeDirection } from "../app/components/usePhotoSwipe";
import { favoriteStorageKey, MAX_GALLERY_FAVORITES, parseFavoriteIds } from "../app/lib/gallery-favorites";

describe("Balayage et favoris", () => {
  it("reconnaît seulement un geste horizontal suffisant", () => {
    expect(swipeDirection(-45, 4)).toBe(1);
    expect(swipeDirection(90, 8)).toBe(-1);
    expect(swipeDirection(42, 0)).toBeNull();
    expect(swipeDirection(60, 42)).toBeNull();
  });

  it("valide et borne la sélection avant consultation de la base", () => {
    const id = "71c5d1d1-1b7c-4bd0-9e45-61403331cf72";
    expect(parseFavoriteIds(`${id},${id}`)).toEqual([id]);
    expect(parseFavoriteIds(`${id},`)).toBeNull();
    expect(parseFavoriteIds(Array(MAX_GALLERY_FAVORITES + 1).fill(id).join(","))).toBeNull();
    expect(favoriteStorageKey("x", "invites")).not.toBe(favoriteStorageKey("x", "maries"));
  });
});
