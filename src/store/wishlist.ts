"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type WishlistState = {
  ids: string[];
  toggle: (id: string) => boolean; // retorna true se passou a ser favorito
  has: (id: string) => boolean;
};

export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const on = !get().ids.includes(id);
        set({ ids: on ? [id, ...get().ids] : get().ids.filter((x) => x !== id) });
        return on;
      },
      has: (id) => get().ids.includes(id),
    }),
    { name: "caze-favoritos", version: 1 },
  ),
);

/** Vistos recentemente (para "continue de onde parou"). */
type RecentState = { slugs: string[]; push: (slug: string) => void };
export const useRecent = create<RecentState>()(
  persist(
    (set, get) => ({
      slugs: [],
      push: (slug) => set({ slugs: [slug, ...get().slugs.filter((s) => s !== slug)].slice(0, 12) }),
    }),
    { name: "caze-vistos", version: 1 },
  ),
);
