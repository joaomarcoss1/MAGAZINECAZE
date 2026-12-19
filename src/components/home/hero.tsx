import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { salesEbookPriceCents } from "@/lib/catalog/colecao-vendas";
import { formatBRL } from "@/lib/format";
import { isEditorialOnly } from "@/lib/env";

export function Hero({ hasCatalog }: { hasCatalog: boolean }) {
  return (
    <section>
      <div className="relative isolate flex min-h-[29rem] items-start overflow-hidden rounded-[1.75rem] border border-caja-300/60 bg-brand-950 text-white shadow-[0_24px_70px_-35px_rgba(7,21,40,.6)] sm:min-h-[29rem] sm:items-center">
        <div className="absolute inset-x-0 bottom-0 -z-20 h-[56%] sm:inset-0 sm:h-full">
          <Image
            src="/editorial/vitrine-nova-colecao.webp"
            alt=""
            fill
            preload
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="storefront-hero-image object-cover object-[72%_52%] sm:object-center"
          />
        </div>
        <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-brand-950 via-brand-950/90 to-transparent sm:bg-linear-to-r sm:from-brand-950 sm:via-brand-950/86 sm:via-39% sm:to-transparent" />
        <span aria-hidden className="pointer-events-none absolute inset-3 -z-10 rounded-[1.2rem] border border-white/12 sm:inset-4" />
        <div className="w-full px-6 pb-32 pt-8 sm:w-3/4 sm:px-12 sm:py-12 lg:w-[59%] lg:px-10 lg:py-12 xl:px-12">
          <p className="storefront-enter mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-caja-200">
            <span className="h-px w-7 bg-caja-400" aria-hidden />
            Do Nordeste para o Brasil
          </p>
          <h1 className="storefront-enter storefront-delay-1 max-w-[12ch] font-serif text-[2.65rem] font-normal leading-[1.01] tracking-tight min-[380px]:text-5xl sm:text-6xl lg:text-7xl">
            Seu próximo passo <em className="not-italic text-caja-200">começa aqui.</em>
          </h1>
          <p className="storefront-enter storefront-delay-2 mt-5 max-w-sm text-sm leading-relaxed text-brand-100 sm:text-base">
            E-books para vender melhor e uma seleção de tecnologia para estudar e trabalhar.
          </p>
          <div className="storefront-enter storefront-delay-3 mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link prefetch={false} href="/colecao-vendas"
              className="storefront-action group inline-flex min-h-12 items-center gap-2 rounded-xl bg-linear-to-r from-caja-200 to-caja-300 px-5 text-sm font-bold text-brand-950 shadow-[0_8px_28px_-10px_#ffdb6e] hover:from-caja-100 hover:to-caja-200">
              {isEditorialOnly(process.env) ? "Conhecer os e-books" : "E-books por " + formatBRL(salesEbookPriceCents)}
              <ArrowRight className="storefront-arrow size-4" aria-hidden />
            </Link>
            <Link prefetch={false} href={hasCatalog ? "/produtos" : "/selecao"}
              className="storefront-action inline-flex min-h-12 items-center rounded-xl border border-white/35 bg-brand-950/90 px-4 text-sm font-semibold text-white hover:bg-brand-800">
              {hasCatalog ? "Explorar catálogo" : "Seleção de parceiros"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
