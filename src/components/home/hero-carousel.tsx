"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, GraduationCap, Sparkles, Wrench } from "lucide-react";
import { cn } from "@/lib/format";

const slides = [
  {
    eyebrow: "Rumo à federal",
    title: "ENEM 2027 com até 50% OFF",
    text: "Preparatório completo com correção de redação ilimitada e simulados com TRI.",
    cta: "Garantir minha vaga",
    href: "/categoria/enem-vestibulares",
    image: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1600&q=75",
    icon: GraduationCap,
    bg: "from-brand-950/95 via-brand-900/80 to-brand-900/10",
    accent: "text-caja-400",
    button: "bg-sol-500 hover:bg-sol-600 text-white",
  },
  {
    eyebrow: "Profissão nova",
    title: "Cursos que viram renda",
    text: "Eletricista, confeitaria, marketing digital e mais — com certificado.",
    cta: "Ver cursos",
    href: "/categoria/profissionalizantes",
    image: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1600&q=75",
    icon: Wrench,
    bg: "from-sol-700/95 via-sol-600/80 to-sol-500/10",
    accent: "text-caja-200",
    button: "bg-white text-sol-700 hover:bg-caja-100",
  },
  {
    eyebrow: "Novidade · Lojas parceiras",
    title: "Livros e achadinhos para estudar melhor",
    text: "Kindle, fones, calculadoras e best-sellers das maiores lojas do Brasil.",
    cta: "Explorar parceiros",
    href: "/categoria/livros",
    image: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1600&q=75",
    icon: BookOpen,
    bg: "from-brand-950/95 via-mandacaru-700/80 to-mandacaru-700/10",
    accent: "text-caja-300",
    button: "bg-caja-400 text-ink-900 hover:bg-caja-300",
  },
];

const DURATION = 6000;

export function HeroCarousel() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const go = useCallback((n: number) => setI((n + slides.length) % slides.length), []);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => go(i + 1), DURATION);
    return () => clearTimeout(t);
  }, [i, paused, go]);

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Destaques"
      className="group relative h-[300px] overflow-hidden rounded-3xl shadow-[var(--shadow-lift)] sm:h-[340px] lg:h-[380px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
        touch.current = null;
      }}
    >
      {slides.map((s, idx) => {
        const on = idx === i;
        return (
          <div
            key={s.href}
            aria-hidden={!on}
            className={cn(
              "absolute inset-0 transition-all duration-700 ease-[var(--ease-out-expo)]",
              on ? "z-10 opacity-100" : "z-0 opacity-0",
            )}
          >
            <Image
              src={s.image}
              alt=""
              fill
              priority={idx === 0}
              sizes="(min-width: 1024px) 70vw, 100vw"
              className={cn("object-cover transition-transform duration-[7000ms] ease-out", on ? "scale-110" : "scale-100")}
            />
            <div className={cn("absolute inset-0 bg-gradient-to-r", s.bg)} />
            {/* Decoração */}
            <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-2xl" />
            <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-20" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden>
              <path d="M0 60 Q150 20 300 60 T600 60 T900 60 T1200 60 V100 H0z" fill="white" />
            </svg>

            <div className="relative flex h-full max-w-xl flex-col justify-center px-7 sm:px-12">
              <p className={cn("flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em]", s.accent, on && "animate-fade-up")}>
                <Sparkles className="size-3.5" /> {s.eyebrow}
              </p>
              <h2 className={cn("mt-3 text-3xl font-extrabold leading-[1.05] text-white sm:text-5xl", on && "animate-fade-up [animation-delay:80ms]")}>
                {s.title}
              </h2>
              <p className={cn("mt-3 max-w-md text-sm text-white/85 sm:text-base", on && "animate-fade-up [animation-delay:160ms]")}>{s.text}</p>
              <Link
                href={s.href}
                tabIndex={on ? 0 : -1}
                className={cn(
                  "btn-shine mt-6 inline-flex w-fit items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold shadow-lg transition hover:-translate-y-0.5 active:scale-95",
                  s.button,
                  on && "animate-fade-up [animation-delay:240ms]",
                )}
              >
                {s.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        );
      })}

      <button aria-label="Anterior" onClick={() => go(i - 1)} className="absolute left-3 top-1/2 z-20 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 opacity-0 shadow-lg transition hover:scale-110 group-hover:opacity-100 sm:flex">
        <ChevronLeft className="size-5" />
      </button>
      <button aria-label="Próximo" onClick={() => go(i + 1)} className="absolute right-3 top-1/2 z-20 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-900 opacity-0 shadow-lg transition hover:scale-110 group-hover:opacity-100 sm:flex">
        <ChevronRight className="size-5" />
      </button>

      <div className="absolute bottom-5 left-7 z-20 flex gap-2 sm:left-12">
        {slides.map((s, idx) => (
          <button key={s.href} aria-label={`Ir para o destaque ${idx + 1}`} aria-current={idx === i} onClick={() => go(idx)} className="h-1.5 w-8 overflow-hidden rounded-full bg-white/30">
            {idx === i && (
              <span
                key={`${i}-${paused}`}
                className="block h-full rounded-full bg-white"
                style={{ animation: paused ? "none" : `progress ${DURATION}ms linear forwards`, width: paused ? "100%" : undefined }}
              />
            )}
          </button>
        ))}
      </div>
      <style>{`@keyframes progress{from{width:0}to{width:100%}}`}</style>
    </section>
  );
}
