"use client";
import { create } from "zustand";

/** "cart" mostra o botão "Ver carrinho" no aviso, sem tirar o cliente da página. */
export type Toast = { id: number; title: string; description?: string; tone?: "success" | "info" | "error"; action?: "cart" };

type UIState = {
  cartOpen: boolean;
  menuOpen: boolean;
  toasts: Toast[];
  openCart: () => void;
  closeCart: () => void;
  setMenu: (open: boolean) => void;
  toast: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
};

let seq = 0;

export const useUI = create<UIState>()((set, get) => ({
  cartOpen: false,
  menuOpen: false,
  toasts: [],
  openCart: () => set({ cartOpen: true }),
  closeCart: () => set({ cartOpen: false }),
  setMenu: (menuOpen) => set({ menuOpen }),
  toast: (t) => {
    const id = ++seq;
    set({ toasts: [...get().toasts.slice(-2), { ...t, id }] });
    setTimeout(() => get().dismiss(id), t.action ? 4500 : 3200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
