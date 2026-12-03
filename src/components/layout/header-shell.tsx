"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/format";

/** Cabeçalho fixo que fica mais compacto e com vidro fosco ao rolar. */
export function HeaderShell({ top, main, nav }: { top: React.ReactNode; main: React.ReactNode; nav: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="sticky top-0 z-40">
      <div className={cn("grid transition-all duration-300", scrolled ? "grid-rows-[0fr]" : "grid-rows-[1fr]")}>
        <div className="overflow-hidden">{top}</div>
      </div>
      <div className={cn("transition-all duration-300", scrolled ? "glass shadow-lg" : "bg-gradient-to-r from-brand-800 via-brand-700 to-brand-800")}>
        {main}
      </div>
      <div className={cn("transition-all duration-300", scrolled && "lg:shadow-md")}>{nav}</div>
    </header>
  );
}
