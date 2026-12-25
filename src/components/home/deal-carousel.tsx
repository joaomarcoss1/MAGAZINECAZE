"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, ShieldCheck } from "lucide-react";
import type { HotmartEbook } from "@/lib/catalog/hotmart-ebooks";

const slideMs = 5500;
const motionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (onChange: () => void) => {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

/** Banner de ofertas: gira sozinho, pausa no mouse/foco, aceita arrastar no celular e respeita "reduzir movimento". */
export function DealCarousel({ books, price }: { books: readonly HotmartEbook[]; price: string }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userStopped, setStopped] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(subscribeMotion, () => window.matchMedia(motionQuery).matches, () => false);
  const stopped = userStopped ?? reducedMotion;
  const touchX = useRef<number | null>(null);
  const count = books.length;

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  useEffect(() => {
    if (paused || stopped || count < 2) return;
    const timer = window.setTimeout(() => go(index + 1), slideMs);
    return () => window.clearTimeout(timer);
  }, [index, paused, stopped, count, go]);

  const book = books[index];
  const running = !paused && !stopped;

  return (
    <section aria-roledescription="carrossel" aria-label="Ofertas em destaque"
      className="deal-carousel relative isolate overflow-hidden rounded-2xl bg-brand-950 text-white shadow-[0_18px_50px_-30px_rgba(7,21,40,.7)]"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}>
      <div aria-hidden className="deal-glow pointer-events-none absolute -right-24 -top-24 -z-10 size-96 rounded-full bg-caja-400/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 -z-10 size-80 rounded-full bg-coral-600/20 blur-3xl" />

      <div key={book.slug} aria-live={running ? "off" : "polite"}
        className="deal-slide grid min-h-[15.5rem] grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-3 px-5 pb-12 pt-5 sm:min-h-[17rem] sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-8 sm:px-10 sm:pb-14 sm:pt-6">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
            <span className="deal-badge rounded-full bg-coral-600 px-2.5 py-1 text-white">Lançamento</span>
            <span className="text-caja-200">{book.kicker}</span>
          </p>
          <h2 className="mt-3 line-clamp-2 font-display text-xl font-extrabold leading-tight sm:text-3xl lg:text-[2.1rem]">{book.title}</h2>
          <p className="mt-2 line-clamp-2 max-w-xl text-sm text-brand-100 sm:text-base">{book.pitch}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="leading-none">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-brand-200">E-book em PDF</span>
              <span className="text-2xl font-extrabold text-caja-200 sm:text-3xl">{price}</span>
            </p>
            <a href={book.checkoutUrl} rel="noopener"
              className="storefront-action btn-shine inline-flex min-h-11 items-center rounded-xl bg-linear-to-r from-caja-200 to-caja-300 px-5 text-sm font-extrabold text-brand-950 shadow-[0_8px_24px_-10px_#ffdb6e] hover:from-caja-100 hover:to-caja-200">
              Comprar agora
            </a>
            <Link prefetch={false} href={"/ebook/" + book.slug} className="hidden text-sm font-semibold text-white underline-offset-4 hover:underline sm:inline">
              Ver detalhes
            </Link>
          </div>
          <p className="mt-3 hidden items-center gap-1.5 text-xs text-brand-200 sm:flex">
            <ShieldCheck className="size-3.5" aria-hidden /> Pagamento pela Hotmart · acesso enviado ao seu e-mail
          </p>
        </div>
        <Link prefetch={false} href={"/ebook/" + book.slug} tabIndex={-1} aria-hidden className="deal-cover relative block justify-self-end">
          <Image src={book.image} alt="" width={440} height={632} preload={index === 0}
            sizes="(min-width: 640px) 150px, 120px"
            className="w-[7.5rem] rounded-md shadow-[0_20px_40px_-12px_rgba(0,0,0,.65)] sm:w-[8.5rem]" />
          {book.bonus && <span className="absolute -bottom-2 -left-3 max-w-[8rem] rounded-lg bg-caja-200 px-2 py-1 text-[10px] font-extrabold leading-tight text-brand-950 shadow">{book.bonus}</span>}
        </Link>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 px-4 pb-3 sm:px-10">
        <div className="flex flex-1 gap-1.5" role="tablist" aria-label="Escolher oferta">
          {books.map((item, i) => (
            <button key={item.slug} type="button" role="tab" aria-selected={i === index} aria-label={item.title}
              onClick={() => go(i)} className="group relative h-6 flex-1">
              <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
                <span className={"block h-full rounded-full bg-caja-200 " + (i < index ? "w-full" : i === index ? (running ? "deal-progress" : "w-full") : "w-0")}
                  style={i === index && running ? { animationDuration: slideMs + "ms" } : undefined} />
              </span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setStopped(!stopped)} aria-label={stopped ? "Retomar rotação" : "Pausar rotação"}
          className="grid size-8 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          {stopped ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
        </button>
        <button type="button" onClick={() => go(index - 1)} aria-label="Oferta anterior" className="grid size-8 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <button type="button" onClick={() => go(index + 1)} aria-label="Próxima oferta" className="grid size-8 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}
