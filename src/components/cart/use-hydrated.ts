"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** true só no navegador, depois da hidratação (evita divergência com o localStorage). */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}
